// Uso: node tools/render.mjs songs/ferro-fundido.js [--lufs -9] [--tp -1] [--sr 44100]
// Renderiza em Chromium headless (OfflineAudioContext), masteriza, analisa e grava
// renders/<id>.wav (24-bit), renders/<id>.report.json; depois corre tools/analyze.sh.
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const songPath = resolve(args.find((a) => !a.startsWith('--') && !/^-?\d/.test(a)) || 'songs/ferro-fundido.js');
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? Number(args[i + 1]) : d; };

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
page.on('console', (m) => console.log('[page]', m.text()));
page.on('pageerror', (e) => { console.error('[pageerror]', e); process.exitCode = 1; });
await page.goto(pathToFileURL(resolve(root, 'tools/harness.html')).href);
await page.addScriptTag({ path: songPath });
const meta = await page.evaluate(async ({ lufs, tp, sr }) => {
  const song = Object.values(window.ForjaSongs).pop();
  const r = await window.ForjaRender.renderSong(song, { sampleRate: sr, targetLUFS: lufs, ceilingTP: tp });
  const wav = new Uint8Array(window.ForjaAnalysis.encodeWAV(r.channels, r.sampleRate, 24));
  window.__wav = wav;
  return { id: song.id, title: song.title, bpm: song.bpm, key: song.key, sections: song.sections, pre: r.pre, post: r.post, bytes: wav.length };
}, { lufs: opt('--lufs', undefined), tp: opt('--tp', undefined), sr: opt('--sr', 44100) });

const CH = 6 * 1024 * 1024, parts = [];
for (let o = 0; o < meta.bytes; o += CH) {
  const b64 = await page.evaluate(([o, n]) => { const s = window.__wav.subarray(o, o + n); let bin = ''; for (let i = 0; i < s.length; i += 32768) bin += String.fromCharCode.apply(null, s.subarray(i, i + 32768)); return btoa(bin); }, [o, CH]);
  parts.push(Buffer.from(b64, 'base64'));
}
await browser.close();
mkdirSync(resolve(root, 'renders'), { recursive: true });
const wavPath = resolve(root, 'renders', meta.id + '.wav');
writeFileSync(wavPath, Buffer.concat(parts));
delete meta.post.series; delete meta.pre.series;
writeFileSync(resolve(root, 'renders', meta.id + '.report.json'), JSON.stringify(meta, null, 2));
console.log('\n== Análise interna (JS, pós-master) ==\n' + JSON.stringify(meta.post, null, 2));
console.log('\nWAV:', wavPath);
execFileSync('bash', [resolve(root, 'tools/analyze.sh'), wavPath], { stdio: 'inherit' });
