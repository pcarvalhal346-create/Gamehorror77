// Gera o link strudel.cc para um ficheiro .strudel.js (mesmo formato do REPL: #base64(utf8) URI-encoded)
import { readFileSync } from 'node:fs';
const code = readFileSync(process.argv[2], 'utf8');
console.log('https://strudel.cc/#' + encodeURIComponent(Buffer.from(code, 'utf8').toString('base64')));
