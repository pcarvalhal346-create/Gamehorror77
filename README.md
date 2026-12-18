# Forja: estúdio de produção musical por IA

Sistema para compor, tocar, exportar, analisar e masterizar música com o Claude (mobile ou Claude Code),
usando Strudel (live coding) e um motor próprio em Web Audio API. Tudo gratuito.

## Ouvir no iPhone
Cada música tem:
- um **link Strudel** (`renders/<id>.strudel-url.txt`) que abre e toca no Safari, editável ao vivo;
- uma **página de leitor** (artifact claude.ai) com o MP3 masterizado e as medições.

Lista em [`docs/publicados.md`](docs/publicados.md).

## Usar no Claude mobile (sem computador ligado)
Definições → Conectores → **Adicionar conector personalizado** e cola:
- `https://music-studio.linxule.com/mcp` (player Strudel no próprio chat, links de partilha)
- `https://play.djopus.party/mcp` (DJ ao vivo: o Claude escreve e toca numa aba do Safari)

Ambos são gratuitos, sem conta e foram testados por este sistema (`python3 tools/mcp-test.py <url>`).

## Usar no Claude Code (nuvem ou local)
Lê o [`CLAUDE.md`](CLAUDE.md). Comandos: `/nova-musica`, `/render`, `/analisar`, `/masterizar`, `/publicar-musica`.

```bash
node tools/render.mjs songs/ferro-fundido.js                 # master Forja → renders/
node tools/strudel-test.mjs songs/eterno-agora.strudel.js 30  # testa no strudel.cc real
node tools/master.mjs renders/<id>.strudel-capture.wav renders/<id>
tools/analyze.sh renders/<id>.wav                             # verificação ffmpeg
node tools/build-player.mjs <id>                              # página do leitor
```
Requisitos: Node 22, ffmpeg, Playwright + Chromium (já presentes nas sessões Claude Code na nuvem).
