// Gera a página do leitor de uma música: dist/<id>/index.html + <id>.mp3
// Uso: node tools/build-player.mjs <id>   (precisa de renders/<id>.mp3 e renders/<id>.report.json)
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const id = process.argv[2];
const M = JSON.parse(readFileSync(`songs/${id}.meta.json`, 'utf8'));
const rep = JSON.parse(readFileSync(`renders/${id}.report.json`, 'utf8'));
const post = rep.post;
const code = M.strudel ? readFileSync(M.strudel, 'utf8') : null;
const strudelUrl = code ? 'https://strudel.cc/#' + encodeURIComponent(Buffer.from(code, 'utf8').toString('base64')) : '';
// picos para desenhar a forma de onda (800 pontos)
const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', `renders/${id}.mp3`, '-f', 'f32le', '-ac', '1', '-ar', '8000', '-'], { maxBuffer: 1 << 28 });
const f = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4), N = 800, peaks = [];
for (let i = 0; i < N; i++) { let m = 0; const a = Math.floor(i * f.length / N), z = Math.floor((i + 1) * f.length / N); for (let j = a; j < z; j++) m = Math.max(m, Math.abs(f[j])); peaks.push(+m.toFixed(3)); }
const duration = f.length / 8000;
const fmt = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const data = { id: M.engine ? id : null, bpm: M.bpm, sections: M.sections, duration, peaks, post, target: M.target, chain: M.chain, analysisNote: M.analysisNote };
const inline = (p) => `<script>\n${readFileSync(p, 'utf8').replace(/<\/script/gi, '<\\/script')}\n</script>`;
const engine = M.engine ? ['studio/engine.js', 'studio/analysis.js', 'studio/render.js', M.engine].map(inline).join('\n') : '';
let html = readFileSync('player/template.html', 'utf8');
const rep_ = { TITLE: M.title, GENRE: M.genre, BPM: M.bpm, KEY: M.key, DURATION: fmt(duration), STRUDEL_URL: strudelUrl, MP3: `${id}.mp3`, UNTESTED: M.untested, FOOTER: M.engine ? 'Gerado pelo motor Forja (Web Audio API). O botão Strudel abre a versão live-coding desta faixa no strudel.cc, editável em tempo real; usa samples e efeitos do próprio Strudel, por isso soa parecida mas não idêntica ao master acima.' : 'O MP3 acima é a gravação desta mesma versão Strudel, tocada no strudel.cc e masterizada pelo Forja. O botão Strudel abre o código para ouvir e mexer em tempo real.', DATA_JSON: JSON.stringify(data).replace(/</g, '\\u003c'), ENGINE_SCRIPTS: engine };
for (const [k, v] of Object.entries(rep_)) html = html.split(`{{${k}}}`).join(String(v));
if (!M.engine) html = html.replace('<button id="rerender">Re-renderizar aqui</button>', '').replace(/\$\('rerender'\)\.addEventListener/, "($('rerender')||{addEventListener(){}}).addEventListener");
mkdirSync(`dist/${id}`, { recursive: true });
writeFileSync(`dist/${id}/index.html`, html);
copyFileSync(`renders/${id}.mp3`, `dist/${id}/${id}.mp3`);
writeFileSync(`renders/${id}.strudel-url.txt`, strudelUrl + '\n');
console.log(`dist/${id}/index.html (${(html.length / 1024).toFixed(0)} KB), link Strudel ${strudelUrl.length} chars`);
