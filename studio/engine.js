/* Forja Studio — motor de síntese e mistura em Web Audio API puro.
 * Funciona em OfflineAudioContext (render/export) e AudioContext (tempo real),
 * incluindo Safari iOS. Sem dependências.
 *
 * Conceitos:
 *   S = Studio.create(ctx, {bpm})  -> buses, efeitos, instrumentos
 *   S.bar(n) / S.beat(n)          -> tempo em segundos
 *   instrumentos: S.kick(bus,t,opt), S.reese(bus,t,midi,dur,opt), ...
 *   sidechain: S.duck(bus, t, depth, release)
 */
(function (root) {
  'use strict';

  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const dbToGain = (db) => Math.pow(10, db / 20);

  // ---------- utilitários DSP ----------
  function makeCurve(kind, drive, n = 4096) {
    const c = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      let y;
      switch (kind) {
        case 'tape': y = Math.tanh(x * drive) / Math.tanh(drive); break;        // simétrico, harmónicos ímpares
        case 'tube': { const a = x * drive + 0.15 * drive * x * x;              // assimétrico, pares
          y = Math.tanh(a) / Math.tanh(drive * 1.15); break; }
        case 'fold': y = Math.sin(x * drive * Math.PI / 2); break;              // wavefolder industrial
        case 'hard': y = Math.max(-1, Math.min(1, x * drive)); break;
        default: y = x;
      }
      c[i] = y;
    }
    return c;
  }

  function noiseBuffer(ctx, seconds, seed = 1) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    let s = seed >>> 0 || 1;
    for (let i = 0; i < len; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; d[i] = ((s >>> 0) / 4294967295) * 2 - 1; }
    return b;
  }

  // Resposta impulsional estéreo sintética (sala/plate) com pré-delay e decaimento exponencial
  function reverbIR(ctx, seconds, decay, predelay = 0.01, bright = 0.6) {
    const sr = ctx.sampleRate, len = Math.floor(sr * seconds), pre = Math.floor(sr * predelay);
    const b = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      let s = 1234567 + ch * 777, lp = 0;
      for (let i = pre; i < len; i++) {
        s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
        const n = ((s >>> 0) / 4294967295) * 2 - 1;
        const t = (i - pre) / (len - pre);
        const k = bright * (1 - t) + 0.05;          // o ar escurece com o tempo
        lp += k * (n - lp);
        d[i] = lp * Math.pow(1 - t, decay);
      }
    }
    return b;
  }

  // ---------- fábrica ----------
  function create(ctx, opts = {}) {
    const bpm = opts.bpm || 140;
    const spb = 60 / bpm;                 // segundos por tempo
    const S = { ctx, bpm, spb, mtof, dbToGain };
    S.beat = (b) => b * spb;
    S.bar = (n) => n * 4 * spb;
    S.step = (n) => n * spb / 4;          // semicolcheias
    S.noise = noiseBuffer(ctx, 4, 99);
    S.noise2 = noiseBuffer(ctx, 4, 4242);

    const g = (v = 1) => { const n = ctx.createGain(); n.gain.value = v; return n; };
    const biq = (type, f, q = 0.707, gain = 0) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.gain.value = gain; return n; };
    const shaper = (kind, drive, os) => { const n = ctx.createWaveShaper(); n.curve = makeCurve(kind, drive); n.oversample = os || '2x'; return n; };
    const comp = (th, ratio, atk, rel, knee = 6) => { const c = ctx.createDynamicsCompressor(); c.threshold.value = th; c.ratio.value = ratio; c.attack.value = atk; c.release.value = rel; c.knee.value = knee; return c; };
    S.g = g; S.biq = biq; S.shaper = shaper; S.comp = comp;

    // Cadeia em série: devolve {input, output}
    S.chain = (...nodes) => { for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]); return { input: nodes[0], output: nodes[nodes.length - 1], nodes }; };

    // Saturação paralela (dry/wet) — mantém transientes
    S.parallelSat = (kind, drive, mix) => {
      const inp = g(), out = g(), dry = g(1 - mix * 0.5), wet = g(mix), sh = shaper(kind, drive);
      inp.connect(dry).connect(out); inp.connect(sh).connect(wet).connect(out);
      return { input: inp, output: out };
    };

    // ---------- master ----------
    const master = g(1);
    const mHP = biq('highpass', 28, 0.7);                 // limpa infra-graves
    const mLow = biq('lowshelf', 110, 0.7, -2.0);            // corrige excesso de graves (análise v1)
    const mMud = biq('peaking', 320, 0.9, -1.5);          // tira lama
    const mPres = biq('peaking', 2800, 0.8, 2.0);         // presença (altifalantes de telemóvel)
    const mAir = biq('highshelf', 9000, 0.7, 2.0);        // ar
    const mGlue = comp(-14, 2.5, 0.02, 0.18, 8);          // glue bus compression
    const mSat = shaper('tape', 1.3, '4x');
    const mDC = biq('highpass', 12, 0.5);                 // bloqueador de DC pós-saturação
    const mTrim = g(dbToGain(-3));
    master.connect(mHP).connect(mLow).connect(mMud).connect(mPres).connect(mAir).connect(mGlue).connect(mSat).connect(mDC).connect(mTrim).connect(ctx.destination);
    S.master = master; S.masterTrim = mTrim; S.masterEQ = { mHP, mLow, mMud, mAir };

    // ---------- sends de efeitos ----------
    const revIn = g(1), rev = ctx.createConvolver();
    rev.buffer = reverbIR(ctx, 3.2, 3.2, 0.025, 0.55);
    const revHP = biq('highpass', 350), revLP = biq('lowpass', 7000);
    revIn.connect(revHP).connect(rev).connect(revLP).connect(g(1.4)).connect(master);
    S.reverb = revIn;

    // Delay ping-pong a 3/16 (pontuado) com feedback filtrado
    const dIn = g(1), dL = ctx.createDelay(4), dR = ctx.createDelay(4), fb = g(0.42), dLP = biq('lowpass', 3500), dHP = biq('highpass', 400);
    dL.delayTime.value = S.step(3); dR.delayTime.value = S.step(3);
    const merger = ctx.createChannelMerger(2);
    dIn.connect(dHP).connect(dL); dL.connect(dR); dR.connect(dLP).connect(fb).connect(dL);
    dL.connect(merger, 0, 0); dR.connect(merger, 0, 1);
    const dOut = g(0.7); merger.connect(dOut); dOut.connect(master); dOut.connect(revIn);
    S.delay = dIn;

    // ---------- buses ----------
    // Cada bus: input -> EQ/comp/sat -> duck (sidechain) -> pan -> master, + sends
    S.bus = (name, o = {}) => {
      const input = g(1);
      let last = input;
      const add = (n) => { last.connect(n.input || n); last = n.output || n; return n; };
      if (o.hp) add(biq('highpass', o.hp, 0.7));
      if (o.lp) add(biq('lowpass', o.lp, 0.7));
      if (o.eq) o.eq.forEach(([type, f, q, gain]) => add(biq(type, f, q, gain)));
      if (o.comp) add(comp(...o.comp));
      if (o.sat) add(S.parallelSat(o.sat[0], o.sat[1], o.sat[2]));
      const sweep = o.sweep ? add(biq('lowpass', 20000, o.sweepQ || 1.2)) : null;
      const duck = g(1); add(duck);
      const vol = g(dbToGain(o.db || 0)); add(vol);
      let out = vol;
      if (o.wide) {                       // alargamento Haas: L direto, R atrasado (só usar em buses sem graves)
        const m = ctx.createChannelMerger(2), dl = ctx.createDelay(0.05); dl.delayTime.value = o.wide / 1000;
        const sp = ctx.createChannelSplitter(2), st = g(1); st.channelCount = 2; st.channelCountMode = 'explicit'; // mono→estéreo (upmix)
        vol.connect(st).connect(sp); sp.connect(m, 0, 0); sp.connect(dl, 1); dl.connect(m, 0, 1); out = m;   // preserva o estéreo nativo
      }
      if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = o.pan || 0; out.connect(p); out = p; }
      out.connect(master);
      const sendR = g(o.rev || 0), sendD = g(o.dly || 0);
      vol.connect(sendR).connect(S.reverb); vol.connect(sendD).connect(S.delay);
      return { name, input, duck, vol, sendR, sendD, out, sweep };
    };

    // Sidechain: mergulho de ganho sincronizado com o bombo (curva tipo "volume shaper")
    S.duck = (bus, t, depth = 0.8, release = spb * 0.45) => {
      const p = bus.duck.gain;
      p.setValueAtTime(1, Math.max(0, t - 0.003));
      p.linearRampToValueAtTime(1 - depth, t + 0.004);
      p.setTargetAtTime(1, t + 0.02, release / 3.5);
    };

    // Automação genérica de parâmetro
    S.ramp = (param, pts, type = 'lin') => {
      pts.forEach(([t, v], i) => {
        if (i === 0) param.setValueAtTime(v, t);
        else if (type === 'exp') param.exponentialRampToValueAtTime(Math.max(1e-4, v), t);
        else param.linearRampToValueAtTime(v, t);
      });
    };

    // ---------- envelope ----------
    function env(param, t, a, d, s, r, dur, peak = 1, base = 0) {
      param.setValueAtTime(base, t);
      param.linearRampToValueAtTime(peak, t + a);
      param.setTargetAtTime(base + (peak - base) * s, t + a, d / 3);
      const off = t + Math.max(dur, a + 0.001);
      param.setTargetAtTime(base, off, r / 4);
      return off + r;
    }
    S.env = env;

    // ================= INSTRUMENTOS =================

    // Bombo industrial: seno com pitch-drop + click + distorção
    S.kick = (bus, t, o = {}) => {
      const tone = o.tone || 48, punch = o.punch || 260, decay = o.decay || 0.42, drive = o.drive || 2.2;
      const osc = ctx.createOscillator(); osc.type = 'sine';
      osc.frequency.setValueAtTime(punch, t);
      osc.frequency.exponentialRampToValueAtTime(tone * 1.6, t + 0.035);
      osc.frequency.exponentialRampToValueAtTime(tone, t + 0.12);
      const amp = g(0);
      amp.gain.setValueAtTime(0, t); amp.gain.linearRampToValueAtTime(1, t + 0.002);
      amp.gain.setTargetAtTime(0, t + 0.06, decay / 4);
      const sh = shaper('tape', drive), lp = biq('lowpass', 5000);
      osc.connect(amp).connect(sh).connect(lp).connect(bus.input);
      // click
      const n = ctx.createBufferSource(); n.buffer = S.noise; const nh = biq('bandpass', 3800, 1.2), ng = g(0);
      ng.gain.setValueAtTime(o.click ?? 0.5, t); ng.gain.exponentialRampToValueAtTime(1e-4, t + 0.012);
      n.connect(nh).connect(ng).connect(bus.input);
      osc.start(t); osc.stop(t + decay + 0.2); n.start(t, Math.random() * 2); n.stop(t + 0.02);
    };

    // Tarola big-beat: corpo tonal + ruído, com "crack"
    S.snare = (bus, t, o = {}) => {
      const vel = o.vel ?? 1, decay = o.decay || 0.22;
      const body = ctx.createOscillator(); body.type = 'triangle';
      body.frequency.setValueAtTime(o.pitch || 220, t); body.frequency.exponentialRampToValueAtTime((o.pitch || 220) * 0.6, t + 0.08);
      const bg = g(0); bg.gain.setValueAtTime(0.7 * vel, t); bg.gain.exponentialRampToValueAtTime(1e-4, t + 0.12);
      body.connect(bg).connect(bus.input);
      const n = ctx.createBufferSource(); n.buffer = S.noise2;
      const hp = biq('highpass', 900), pk = biq('peaking', 4200, 1, 5), ng = g(0);
      ng.gain.setValueAtTime(vel, t); ng.gain.setTargetAtTime(0, t + 0.01, decay / 4);
      n.connect(hp).connect(pk).connect(ng).connect(bus.input);
      body.start(t); body.stop(t + 0.2); n.start(t, (t * 13.37) % 3); n.stop(t + decay + 0.1);
    };

    // Palmas: 3 rajadas de ruído
    S.clap = (bus, t, o = {}) => {
      const vel = o.vel ?? 1;
      [0, 0.011, 0.022].forEach((dt, i) => {
        const n = ctx.createBufferSource(); n.buffer = S.noise; const bp = biq('bandpass', 1400, 1.4), ng = g(0);
        const last = i === 2;
        ng.gain.setValueAtTime(vel * 0.9, t + dt); ng.gain.setTargetAtTime(0, t + dt + 0.002, last ? 0.05 : 0.006);
        n.connect(bp).connect(ng).connect(bus.input); n.start(t + dt, 1 + i * 0.3); n.stop(t + dt + (last ? 0.3 : 0.03));
      });
    };

    // Hi-hat metálico: banco de quadradas inarmónicas (estilo 808) + HP
    S.hat = (bus, t, o = {}) => {
      const vel = o.vel ?? 0.6, open = o.open || false, dur = open ? 0.28 : 0.045;
      const mix = g(0.18), hp = biq('highpass', 7200, 0.9), bp = biq('bandpass', 10000, 0.6), amp = g(0);
      [205.3, 304.4, 369.6, 522.7, 540, 800].forEach((f) => { const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = f * (o.tune || 1); o2.connect(mix); o2.start(t); o2.stop(t + dur + 0.1); });
      amp.gain.setValueAtTime(vel, t); amp.gain.setTargetAtTime(0, t + 0.002, dur / 3);
      mix.connect(bp).connect(hp).connect(amp).connect(bus.input);
    };

    // Prato/crash: ruído longo filtrado
    S.crash = (bus, t, o = {}) => {
      const n = ctx.createBufferSource(); n.buffer = S.noise2; const hp = biq('highpass', 4500), ng = g(0);
      ng.gain.setValueAtTime(o.vel ?? 0.5, t); ng.gain.setTargetAtTime(0, t + 0.01, (o.decay || 1.8) / 4);
      n.connect(hp).connect(ng).connect(bus.input); n.start(t, 0.5); n.stop(t + (o.decay || 1.8) + 0.5);
    };

    // Percussão industrial FM ("bigorna"/metal): portadora + moduladora em rácio inarmónico
    S.metal = (bus, t, o = {}) => {
      const f = o.freq || 180, ratio = o.ratio || 3.71, idx = o.index || 900, decay = o.decay || 0.35;
      const car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = g(0), amp = g(0);
      car.frequency.value = f; mod.frequency.value = f * ratio;
      mg.gain.setValueAtTime(idx, t); mg.gain.exponentialRampToValueAtTime(idx * 0.05, t + decay);
      mod.connect(mg).connect(car.frequency);
      amp.gain.setValueAtTime(o.vel ?? 0.5, t); amp.gain.setTargetAtTime(0, t + 0.003, decay / 4);
      const hp = biq('highpass', 250);
      car.connect(amp).connect(hp).connect(bus.input);
      car.start(t); mod.start(t); car.stop(t + decay + 0.3); mod.stop(t + decay + 0.3);
    };

    // Sub-bass: seno puro (com leve 2.º harmónico para se ouvir em telemóvel)
    S.sub = (bus, t, midi, dur, o = {}) => {
      const f = mtof(midi), osc = ctx.createOscillator(), h2 = ctx.createOscillator(), h2g = g(o.harm ?? 0.12), amp = g(0);
      osc.type = 'sine'; osc.frequency.value = f; h2.type = 'sine'; h2.frequency.value = f * 2;
      if (o.glideFrom) { osc.frequency.setValueAtTime(mtof(o.glideFrom), t); osc.frequency.exponentialRampToValueAtTime(f, t + 0.06); h2.frequency.setValueAtTime(mtof(o.glideFrom) * 2, t); h2.frequency.exponentialRampToValueAtTime(f * 2, t + 0.06); }
      osc.connect(amp); h2.connect(h2g).connect(amp); amp.connect(bus.input);
      const end = env(amp.gain, t, 0.006, 0.1, 0.95, 0.05, dur, o.vel ?? 0.9);
      osc.start(t); h2.start(t); osc.stop(end + 0.1); h2.stop(end + 0.1);
    };

    // Reese bass: 2+ serras desafinadas, LP com envelope/LFO, distorção, sem graves (o sub trata disso)
    S.reese = (bus, t, midi, dur, o = {}) => {
      const f = mtof(midi), detune = o.detune ?? 18, voices = [-detune, detune, -detune * 0.37, detune * 0.53];
      const mix = g(0.3), lp = biq('lowpass', o.cutoff || 900, o.q || 4), hp = biq('highpass', 110, 0.7), sh = shaper(o.fold ? 'fold' : 'tube', o.drive || 2.5), amp = g(0);
      const oscs = voices.map((dt, i) => { const s = ctx.createOscillator(); s.type = 'sawtooth'; s.frequency.value = f; s.detune.value = dt; s.connect(mix); return s; });
      // movimento do filtro (wobble lento + envelope de ataque)
      const lfo = ctx.createOscillator(), lg = g(o.lfoDepth ?? 500); lfo.frequency.value = o.lfoRate || (1 / (spb * 2)); lfo.connect(lg).connect(lp.frequency);
      lp.frequency.setValueAtTime((o.cutoff || 900) + (o.envAmt ?? 1800), t);
      lp.frequency.setTargetAtTime(o.cutoff || 900, t + 0.01, 0.08);
      mix.connect(sh).connect(lp).connect(hp).connect(amp).connect(bus.input);
      const end = env(amp.gain, t, 0.008, 0.2, 0.85, 0.06, dur, o.vel ?? 0.6);
      oscs.forEach((s) => { s.start(t); s.stop(end + 0.1); }); lfo.start(t); lfo.stop(end + 0.1);
    };

    // Supersaw: 7 serras desafinadas espalhadas no estéreo
    S.supersaw = (bus, t, midis, dur, o = {}) => {
      const out = g(0), lp = biq('lowpass', o.cutoff || 6000, 0.8), hp = biq('highpass', o.hp || 180);
      const spread = o.spread ?? 22, dets = [-1, -0.66, -0.33, 0, 0.33, 0.66, 1];
      const oscs = [];
      [].concat(midis).forEach((m) => {
        dets.forEach((d) => {
          const s = ctx.createOscillator(); s.type = 'sawtooth'; s.frequency.value = mtof(m); s.detune.value = d * spread + (Math.random() - 0.5) * 3;
          let node = s;
          if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = d * (o.width ?? 0.85); s.connect(p); node = p; }
          const vg = g(d === 0 ? 0.11 : 0.075); node.connect(vg).connect(lp); oscs.push(s);
        });
      });
      if (o.filterTo) lp.frequency.linearRampToValueAtTime(o.filterTo, t + dur);
      lp.connect(hp).connect(out).connect(bus.input);
      const end = env(out.gain, t, o.attack ?? 0.01, 0.3, o.sustain ?? 0.8, o.release ?? 0.12, dur, (o.vel ?? 0.5) / Math.sqrt([].concat(midis).length));
      oscs.forEach((s) => { s.start(t); s.stop(end + 0.1); });
    };

    // Síntese FM de 2 operadores (stabs, sinos, leads metálicos)
    S.fm = (bus, t, midi, dur, o = {}) => {
      const f = mtof(midi), ratio = o.ratio ?? 2, index = o.index ?? 4;
      const car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = g(0), amp = g(0);
      car.type = o.carType || 'sine'; mod.frequency.value = f * ratio; car.frequency.value = f;
      // índice de modulação com envelope próprio (brilho decai)
      mg.gain.setValueAtTime(f * index, t); mg.gain.setTargetAtTime(f * index * (o.indexSustain ?? 0.15), t + 0.005, (o.indexDecay ?? 0.12) / 3);
      mod.connect(mg).connect(car.frequency);
      if (o.feedback) { const fbn = g(f * o.feedback); mod.connect(fbn).connect(mod.frequency); }
      const sh = o.drive ? shaper('tape', o.drive) : g(1);
      car.connect(amp).connect(sh).connect(bus.input);
      const end = env(amp.gain, t, o.attack ?? 0.003, o.decay ?? 0.15, o.sustain ?? 0.3, o.release ?? 0.1, dur, o.vel ?? 0.45);
      car.start(t); mod.start(t); car.stop(end + 0.1); mod.stop(end + 0.1);
    };

    // Riser: ruído com BP a subir + tom a subir
    S.riser = (bus, t, dur, o = {}) => {
      const n = ctx.createBufferSource(); n.buffer = S.noise; n.loop = true;
      const bp = biq('bandpass', 300, 2.5), ng = g(0);
      bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(o.to || 9000, t + dur);
      ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(o.vel ?? 0.5, t + dur);
      ng.gain.setValueAtTime(o.vel ?? 0.5, t + dur); ng.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);
      n.connect(bp).connect(ng).connect(bus.input); n.start(t); n.stop(t + dur + 0.1);
      const s = ctx.createOscillator(); s.type = 'sawtooth'; const sg = g(0), slp = biq('lowpass', 2500);
      s.frequency.setValueAtTime(o.fromHz || 80, t); s.frequency.exponentialRampToValueAtTime(o.toHz || 1600, t + dur);
      sg.gain.setValueAtTime(0.0001, t); sg.gain.exponentialRampToValueAtTime((o.vel ?? 0.5) * 0.25, t + dur); sg.gain.setValueAtTime(0, t + dur + 0.01);
      s.connect(slp).connect(sg).connect(bus.input); s.start(t); s.stop(t + dur + 0.05);
    };

    // Impacto/downlifter: boom + ruído a descer
    S.impact = (bus, t, o = {}) => {
      S.kick(bus, t, { tone: 38, punch: 180, decay: 1.6, drive: 3, click: 0.3 });
      const n = ctx.createBufferSource(); n.buffer = S.noise2; const lp = biq('lowpass', 8000), ng = g(0);
      lp.frequency.setValueAtTime(8000, t); lp.frequency.exponentialRampToValueAtTime(200, t + (o.dur || 2));
      ng.gain.setValueAtTime(o.vel ?? 0.4, t); ng.gain.exponentialRampToValueAtTime(1e-4, t + (o.dur || 2));
      n.connect(lp).connect(ng).connect(bus.input); n.start(t); n.stop(t + (o.dur || 2) + 0.1);
    };

    // Sirene (big beat clássico): quadrada com LFO de pitch
    S.siren = (bus, t, dur, o = {}) => {
      const s = ctx.createOscillator(); s.type = 'square'; s.frequency.value = o.freq || 700;
      const lfo = ctx.createOscillator(), lg = g(o.depth || 250); lfo.frequency.value = o.rate || 1.17; lfo.connect(lg).connect(s.frequency);
      const bp = biq('bandpass', 1200, 1.5), amp = g(0);
      s.connect(bp).connect(amp).connect(bus.input);
      const end = env(amp.gain, t, 0.4, 0.5, 1, 0.8, dur, o.vel ?? 0.12);
      s.start(t); lfo.start(t); s.stop(end + 0.1); lfo.stop(end + 0.1);
    };

    // ---------- agendamento just-in-time ----------
    // Em modo diferido, as notas são guardadas numa fila e só viram nós de áudio
    // pouco antes de tocarem (evita grafos com dezenas de milhares de nós).
    const INSTR = ['kick', 'snare', 'clap', 'hat', 'crash', 'metal', 'sub', 'reese', 'supersaw', 'fm', 'riser', 'impact', 'siren'];
    S.queue = [];
    if (opts.deferred) {
      let flushing = false;
      INSTR.forEach((name) => {
        const real = S[name];
        S[name] = (...args) => { if (flushing) return real(...args); S.queue.push({ t: args[1], run: () => real(...args) }); };
      });
      let idx = 0, sorted = false;
      S.scheduleUntil = (T) => {
        if (!sorted) { S.queue.sort((a, b) => a.t - b.t); sorted = true; }
        flushing = true;
        while (idx < S.queue.length && S.queue[idx].t < T) S.queue[idx++].run();
        flushing = false;
        return idx < S.queue.length;
      };
    }
    return S;
  }

  root.ForjaEngine = { create, mtof, dbToGain, makeCurve };
})(typeof window !== 'undefined' ? window : globalThis);
