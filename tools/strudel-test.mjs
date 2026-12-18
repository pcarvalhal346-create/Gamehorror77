// Abre o link no strudel.cc real (Chromium headless), carrega Play, grava o áudio de saída
// e guarda renders/<nome>.strudel-capture.wav (PCM float sem perdas) para análise com ffmpeg.
// Uso: node tools/strudel-test.mjs songs/x.strudel.js [segundos]
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { basename } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const file = process.argv[2], secs = Number(process.argv[3] || 20);
const code = readFileSync(file, 'utf8');
const url = 'https://strudel.cc/#' + encodeURIComponent(Buffer.from(code, 'utf8').toString('base64'));
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
const errors = [];
page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || /error|not found|undefined/i.test(t)) errors.push(t.slice(0, 200)); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.addInitScript(() => {
  // espelha a saída para um ScriptProcessor: PCM float sem perdas (o MediaRecorder/Opus cria overshoots falsos)
  const orig = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (dest, ...rest) {
    const r = orig.call(this, dest, ...rest);
    if (dest instanceof AudioDestinationNode && dest.context.createScriptProcessor && !(dest.context instanceof OfflineAudioContext)) {
      const ctx = dest.context;
      if (!ctx.__tap) {
        ctx.__tap = ctx.createGain(); const sp = ctx.createScriptProcessor(4096, 2, 2); window.__pcm = []; window.__sr = ctx.sampleRate;
        sp.onaudioprocess = (e) => { const L = e.inputBuffer.getChannelData(0), R = e.inputBuffer.getChannelData(1), o = new Float32Array(L.length * 2); for (let i = 0; i < L.length; i++) { o[2 * i] = L[i]; o[2 * i + 1] = R[i]; } window.__pcm.push(o); };
        orig.call(ctx.__tap, sp); const mute = ctx.createGain(); mute.gain.value = 0; orig.call(sp, mute); orig.call(mute, dest);
      }
      orig.call(this, ctx.__tap);
    }
    return r;
  };
});
await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForTimeout(3000);
const editorOk = await page.evaluate(() => document.body.innerText.includes('setcpm'));
// Play: botão "play" do REPL (ou Ctrl+Enter no editor)
const btn = page.getByRole('button', { name: /play/i }).first();
if (await btn.count()) await btn.click(); else { await page.click('.cm-content'); await page.keyboard.press('Control+Enter'); }
await page.waitForTimeout(secs * 1000);
// eventos por compasso no padrão realmente avaliado pelo strudel.cc (prova que o arranjo funciona lá)
const arrangement = await page.evaluate(() => {
  const pat = window.strudelMirror?.repl?.state?.pattern; if (!pat) return null;
  const out = {}; for (let c = 0; c < 96; c += 8) { const o = {}; pat.queryArc(c + 2, c + 3).filter((h) => h.hasOnset()).forEach((h) => { const k = h.value.s || '?'; o[k] = (o[k] || 0) + 1; }); out['c' + (c + 2)] = o; }
  return out;
});
const total = await page.evaluate(() => { window.__all = new Float32Array(window.__pcm.reduce((n, c) => n + c.length, 0)); let o = 0; for (const c of window.__pcm) { window.__all.set(c, o); o += c.length; } return window.__all.length; });
const parts = [];
for (let o = 0; o < total; o += 1 << 20) {
  const b = await page.evaluate(([o, n]) => { const u = new Uint8Array(window.__all.buffer, o * 4, Math.min(n, window.__all.length - o) * 4); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }, [o, 1 << 20]);
  parts.push(Buffer.from(b, 'base64'));
}
const sr = await page.evaluate(() => window.__sr);
const b64 = total > 0;
await browser.close();
const out = `renders/${basename(file, '.strudel.js')}.strudel-capture.wav`;
if (b64) { const raw = `${out}.f32`; writeFileSync(raw, Buffer.concat(parts)); execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(sr), '-ac', '2', '-i', raw, '-c:a', 'pcm_f32le', out]); unlinkSync(raw); }
console.log(JSON.stringify({ url_length: url.length, editorLoaded: editorOk, captured: b64 ? out : null, errors: [...new Set(errors)].slice(0, 15), arrangement }, null, 1));
