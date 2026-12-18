/* Forja Studio — análise e masterização em JS puro (browser e Node).
 *  - LUFS integrado (ITU-R BS.1770-4 / EBU R128: K-weighting + gating -70/-10)
 *  - Loudness short-term máximo (3 s) e LRA aproximado
 *  - True peak (sobreamostragem 4x, interpolação sinc com janela)
 *  - Contagem de clipping (amostras >= 0 dBFS) e DC offset
 *  - Balanço espectral por bandas (sub/low/mid/high/air) via filtros biquad
 *  - Limitador brickwall com lookahead (true-peak aware) e normalização para alvo LUFS
 *  - Codificador WAV 16/24-bit
 */
(function (root) {
  'use strict';

  // ---------- biquad genérico (coeficientes RBJ) ----------
  function biquadCoefs(type, f0, Q, gainDb, fs) {
    const A = Math.pow(10, gainDb / 40), w = 2 * Math.PI * f0 / fs, cw = Math.cos(w), sw = Math.sin(w), al = sw / (2 * Q);
    let b0, b1, b2, a0, a1, a2;
    if (type === 'highshelf') {
      const s = 2 * Math.sqrt(A) * al;
      b0 = A * ((A + 1) + (A - 1) * cw + s); b1 = -2 * A * ((A - 1) + (A + 1) * cw); b2 = A * ((A + 1) + (A - 1) * cw - s);
      a0 = (A + 1) - (A - 1) * cw + s; a1 = 2 * ((A - 1) - (A + 1) * cw); a2 = (A + 1) - (A - 1) * cw - s;
    } else if (type === 'highpass') {
      b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = (1 + cw) / 2; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al;
    } else if (type === 'lowpass') {
      b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = (1 - cw) / 2; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al;
    } else if (type === 'bandpass') {
      b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al;
    }
    return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
  }
  function filt(x, c) {
    const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    const [b0, b1, b2, a1, a2] = c;
    for (let i = 0; i < x.length; i++) { const v = x[i], o = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = o; y[i] = o; }
    return y;
  }

  // ---------- loudness BS.1770 ----------
  function kWeight(x, fs) {
    // pré-filtro shelf (+4 dB @ ~1681 Hz) + RLB highpass (~38 Hz), parâmetros da norma
    const s = filt(x, biquadCoefs('highshelf', 1681.974450955533, 0.7071752369554196, 3.999843853973347, fs));
    return filt(s, biquadCoefs('highpass', 38.13547087602444, 0.5003270373238773, 0, fs));
  }
  function blockPowers(chs, fs, winSec, hopSec) {
    const kw = chs.map((c) => kWeight(c, fs)), win = Math.round(winSec * fs), hop = Math.round(hopSec * fs), out = [];
    for (let s = 0; s + win <= kw[0].length; s += hop) {
      let z = 0;
      for (const c of kw) { let acc = 0; for (let i = s; i < s + win; i++) acc += c[i] * c[i]; z += acc / win; }
      out.push(z);
    }
    return out;
  }
  const lufsOf = (z) => -0.691 + 10 * Math.log10(z + 1e-20);

  function integratedLoudness(chs, fs) {
    const z = blockPowers(chs, fs, 0.4, 0.1);
    const abs = z.filter((v) => lufsOf(v) > -70);
    if (!abs.length) return -Infinity;
    const rel = lufsOf(abs.reduce((a, b) => a + b, 0) / abs.length) - 10;
    const g = abs.filter((v) => lufsOf(v) > rel);
    return lufsOf(g.reduce((a, b) => a + b, 0) / g.length);
  }
  function shortTerm(chs, fs) {
    const st = blockPowers(chs, fs, 3, 1).map(lufsOf);
    const max = Math.max(...st);
    // LRA (EBU Tech 3342): percentis 10–95 dos blocos short-term com gating -70 / -20 relativo
    const abs = st.filter((v) => v > -70);
    const relGate = 10 * Math.log10(abs.reduce((a, v) => a + Math.pow(10, v / 10), 0) / abs.length) - 20;
    const gated = abs.filter((v) => v > relGate).sort((a, b) => a - b);
    const pct = (p) => gated[Math.min(gated.length - 1, Math.floor(p * (gated.length - 1)))];
    return { maxShortTerm: max, lra: gated.length ? pct(0.95) - pct(0.10) : 0, series: st };
  }

  // ---------- true peak (4x) ----------
  const TP_TAPS = 48, OS = 4;
  const tpKernel = (() => {
    const k = []; for (let p = 0; p < OS; p++) { const row = []; for (let n = 0; n < TP_TAPS; n++) {
      const x = (n - TP_TAPS / 2) + p / OS; const sinc = x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
      const w = 0.5 * (1 - Math.cos(2 * Math.PI * (n + p / OS) / TP_TAPS)); row.push(sinc * w); } k.push(row); }
    return k;
  })();
  function truePeak(ch) {
    let peak = 0;
    for (let i = TP_TAPS / 2; i < ch.length - TP_TAPS / 2; i++) {
      const a = Math.abs(ch[i]); if (a > peak) peak = a;
      if (a < peak * 0.5) continue; // optimização: só interpola perto de picos
      for (let p = 1; p < OS; p++) { let s = 0; const row = tpKernel[p]; for (let n = 0; n < TP_TAPS; n++) s += ch[i - TP_TAPS / 2 + n] * row[n]; const v = Math.abs(s); if (v > peak) peak = v; }
    }
    return peak;
  }

  // ---------- relatório ----------
  function analyze(chs, fs) {
    let sp = 0, clips = 0, dc = 0, sumSq = 0;
    for (const c of chs) for (let i = 0; i < c.length; i++) { const a = Math.abs(c[i]); if (a > sp) sp = a; if (a >= 0.9999) clips++; dc += c[i]; sumSq += c[i] * c[i]; }
    const n = chs[0].length * chs.length;
    const tp = Math.max(...chs.map(truePeak));
    const lufs = integratedLoudness(chs, fs), st = shortTerm(chs, fs);
    const rms = 10 * Math.log10(sumSq / n + 1e-20);
    // bandas (mono)
    const mono = new Float32Array(chs[0].length); for (const c of chs) for (let i = 0; i < c.length; i++) mono[i] += c[i] / chs.length;
    const band = (lo, hi) => { let y = mono; if (lo) y = filt(filt(y, biquadCoefs('highpass', lo, 0.707, 0, fs)), biquadCoefs('highpass', lo, 0.707, 0, fs)); if (hi) y = filt(filt(y, biquadCoefs('lowpass', hi, 0.707, 0, fs)), biquadCoefs('lowpass', hi, 0.707, 0, fs)); let s = 0; for (let i = 0; i < y.length; i++) s += y[i] * y[i]; return 10 * Math.log10(s / y.length + 1e-20); };
    const bands = { 'sub 20-60': band(20, 60), 'low 60-250': band(60, 250), 'mid 250-2k': band(250, 2000), 'high 2k-8k': band(2000, 8000), 'air 8k+': band(8000, 0) };
    // correlação estéreo
    let corr = 1; if (chs.length === 2) { let lr = 0, ll = 0, rr = 0; const [L, R] = chs; for (let i = 0; i < L.length; i++) { lr += L[i] * R[i]; ll += L[i] * L[i]; rr += R[i] * R[i]; } corr = lr / Math.sqrt(ll * rr + 1e-20); }
    const db = (v) => 20 * Math.log10(v + 1e-20);
    return {
      duration: +(chs[0].length / fs).toFixed(2), sampleRate: fs,
      integratedLUFS: +lufs.toFixed(2), maxShortTermLUFS: +st.maxShortTerm.toFixed(2), LRA: +st.lra.toFixed(2),
      samplePeakDBFS: +db(sp).toFixed(2), truePeakDBTP: +db(tp).toFixed(2), clippedSamples: clips,
      rmsDBFS: +rms.toFixed(2), PLR: +(db(tp) - lufs).toFixed(2), dcOffset: +(dc / n).toExponential(2),
      stereoCorrelation: +corr.toFixed(3),
      bandsDB: Object.fromEntries(Object.entries(bands).map(([k, v]) => [k, +v.toFixed(1)])),
    };
  }

  // ---------- limitador brickwall com lookahead ----------
  function limit(chs, fs, ceilingDb = -1.0, releaseMs = 80, lookMs = 5) {
    const ceil = Math.pow(10, ceilingDb / 20), look = Math.round(lookMs * fs / 1000), len = chs[0].length;
    const need = new Float32Array(len);
    for (let i = 0; i < len; i++) { let m = 0; for (const c of chs) { const a = Math.abs(c[i]); if (a > m) m = a; } need[i] = m > ceil ? ceil / m : 1; }
    // mínimo deslizante sobre a janela de lookahead (deque monótono)
    const minW = new Float32Array(len), dq = [];
    for (let i = 0; i < len + look; i++) {
      if (i < len) { while (dq.length && need[dq[dq.length - 1]] >= need[i]) dq.pop(); dq.push(i); }
      const j = i - look; if (j >= 0) { while (dq[0] < j) dq.shift(); minW[j] = need[dq[0]]; }
    }
    // ataque suave (rampa linear dentro do lookahead) + release exponencial
    const rel = Math.exp(-1 / (releaseMs * fs / 1000)), atkStep = 1 / Math.max(1, look);
    let gcur = 1; const gain = new Float32Array(len);
    for (let i = 0; i < len; i++) { const t = minW[i]; if (t < gcur) gcur = Math.max(t, gcur - atkStep); else gcur = t + (gcur - t) * rel; gain[i] = Math.min(gcur, need[i]); }
    return chs.map((c) => { const o = new Float32Array(len); for (let i = 0; i < len; i++) o[i] = c[i] * gain[i]; return o; });
  }

  // Masterização final: ganho até ao alvo LUFS com limitação controlada.
  // maxGR = redução de ganho máxima permitida no limitador (dB). Se o alvo exigir mais,
  // fica pelo máximo seguro e avisa — esmagar a música para ganhar loudness estraga os transientes.
  function master(chs, fs, { targetLUFS = -9, ceilingTP = -1.0, maxIter = 10, maxGR = 8, log = () => {} } = {}) {
    const L0 = integratedLoudness(chs, fs);
    const sp = 20 * Math.log10(Math.max(...chs.map((c) => { let m = 0; for (let i = 0; i < c.length; i++) m = Math.max(m, Math.abs(c[i])); return m; })));
    let ceil = ceilingTP - 0.3;
    const gMax = (ceil - sp) + maxGR;               // ganho máximo: pico empurrado no máximo maxGR dB para dentro do limitador
    let g = Math.min(targetLUFS - L0, gMax), out = chs, best = null;
    for (let it = 0; it < maxIter; it++) {
      const gl = Math.pow(10, g / 20);
      const boosted = chs.map((c) => { const o = new Float32Array(c.length); for (let i = 0; i < c.length; i++) o[i] = c[i] * gl; return o; });
      out = limit(boosted, fs, ceil);
      const tp = 20 * Math.log10(Math.max(...out.map(truePeak)));
      const L = integratedLoudness(out, fs);
      log(`iter ${it}: ganho ${g.toFixed(2)} dB, teto ${ceil.toFixed(2)} → ${L.toFixed(2)} LUFS, TP ${tp.toFixed(2)} dBTP`);
      const okTP = tp <= ceilingTP;
      if (okTP) best = out;
      if (!okTP) { ceil -= (tp - ceilingTP) + 0.1; continue; }
      if (Math.abs(L - targetLUFS) <= 0.3) break;
      const next = Math.min(g + Math.max(-6, Math.min(6, targetLUFS - L)), gMax);
      if (Math.abs(next - g) < 0.05) { log(`alvo ${targetLUFS} LUFS inalcançável com ≤ ${maxGR} dB de limitação: fica em ${L.toFixed(2)} LUFS (a mistura tem picos muito acima do corpo; reduz transientes/clicks ou adensa a mistura).`); break; }
      g = next;
    }
    return best || out;
  }

  // ---------- WAV ----------
  function encodeWAV(chs, fs, bits = 24) {
    const nCh = chs.length, len = chs[0].length, bps = bits / 8, data = len * nCh * bps;
    const buf = new ArrayBuffer(44 + data), v = new DataView(buf);
    const ws = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    ws(0, 'RIFF'); v.setUint32(4, 36 + data, true); ws(8, 'WAVE'); ws(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
    v.setUint16(22, nCh, true); v.setUint32(24, fs, true); v.setUint32(28, fs * nCh * bps, true); v.setUint16(32, nCh * bps, true); v.setUint16(34, bits, true);
    ws(36, 'data'); v.setUint32(40, data, true);
    let o = 44; const max = Math.pow(2, bits - 1) - 1;
    // dither TPDF leve
    for (let i = 0; i < len; i++) for (let c = 0; c < nCh; c++) {
      const d = (Math.random() - Math.random()) / max; let s = Math.max(-1, Math.min(1, chs[c][i] + d)); const q = Math.round(s * max);
      if (bits === 16) v.setInt16(o, q, true); else { v.setUint8(o, q & 255); v.setUint8(o + 1, (q >> 8) & 255); v.setUint8(o + 2, (q >> 16) & 255); }
      o += bps;
    }
    return buf;
  }

  root.ForjaAnalysis = { analyze, integratedLoudness, truePeak, limit, master, encodeWAV };
  if (typeof module !== 'undefined') module.exports = root.ForjaAnalysis;
})(typeof window !== 'undefined' ? window : globalThis);
