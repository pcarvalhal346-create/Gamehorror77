// Masteriza um áudio qualquer (ex.: captura do strudel.cc) com o mesmo limitador/medidor do Forja.
// Uso: node tools/master.mjs entrada.(webm|wav|mp3) saida-base [--lufs -9] [--tp -1.5]
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const A = require('../studio/analysis.js');
const [inp, base] = process.argv.slice(2);
const opt = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? Number(process.argv[i + 1]) : d; };
const SR = 44100;
const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', inp, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 30 });
const f = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4), n = f.length / 2;
const L = new Float32Array(n), R = new Float32Array(n);
for (let i = 0; i < n; i++) { L[i] = f[2 * i]; R[i] = f[2 * i + 1]; }
// corta silêncio inicial (arranque do REPL)
let s0 = 0; while (s0 < n && Math.abs(L[s0]) < 1e-4 && Math.abs(R[s0]) < 1e-4) s0++;
const chs = [L.subarray(s0), R.subarray(s0)];
const pre = A.analyze(chs, SR);
console.log('pré-master:', JSON.stringify({ LUFS: pre.integratedLUFS, TP: pre.truePeakDBTP, clips: pre.clippedSamples, corr: pre.stereoCorrelation }));
const out = A.master(chs, SR, { targetLUFS: opt('--lufs', -9), ceilingTP: opt('--tp', -1.5), log: console.log });
const post = A.analyze(out, SR);
writeFileSync(base + '.wav', Buffer.from(A.encodeWAV(out, SR, 24)));
writeFileSync(base + '.report.json', JSON.stringify({ pre, post }, null, 2));
console.log('pós-master:', JSON.stringify(post, null, 1));
