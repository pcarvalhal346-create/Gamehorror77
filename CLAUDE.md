# Forja: estúdio de produção musical por IA

Este repositório é um sistema de produção musical. Atua como engenheiro de software, produtor musical
profissional e especialista em Strudel, Web Audio API e MCP. Responde em português de Portugal.

## Regra de ouro: cada música termina com um link para ouvir no iPhone

Ao criar ou alterar uma música entrega SEMPRE:
1. **Link Strudel** (`node tools/strudel-link.mjs songs/<id>.strudel.js`): abre e toca no Safari, editável ao vivo.
2. **Link da página do leitor** (artifact claude.ai publicado a partir de `dist/<id>/`): MP3 masterizado + medições.
3. A lista do que **não** foi testado (sê explícito: ex. "não ouvido no Safari", "captura headless pode ter falhas").

## Estrutura

| Caminho | Função |
|---|---|
| `studio/engine.js` | Motor Web Audio: bombo, tarola, palmas, hats, crash, metal FM, sub, Reese, supersaw, FM, riser, impacto, sirene; buses com EQ/compressão/saturação/sidechain/Haas; reverb de convolução e delay ping-pong; master com EQ, glue, fita e DC block. Agendamento just-in-time (`deferred`). |
| `studio/analysis.js` | LUFS integrado (BS.1770-4), short-term, LRA, true peak 4x, clipping, DC, correlação, bandas; limitador com lookahead; masterização iterativa até ao alvo; codificador WAV. |
| `studio/render.js` | Render offline (`OfflineAudioContext` + `suspend()`), masterização e análise. Corre também no iPhone. |
| `songs/<id>.js` | Música no motor Forja (master de referência). |
| `songs/<id>.strudel.js` | Versão Strudel (strudel.cc). |
| `songs/<id>.meta.json` | Título, BPM, tom, secções, alvo de loudness, cadeia, o que não foi testado. |
| `tools/render.mjs` | Render headless do motor Forja → `renders/<id>.wav/.mp3/.m4a/.report.json` + verificação ffmpeg. |
| `tools/strudel-test.mjs` | Abre o link no strudel.cc real, toca, grava o áudio, devolve erros e eventos por secção. |
| `tools/master.mjs` | Masteriza qualquer áudio (ex.: captura do Strudel) com o limitador/medidor Forja. |
| `tools/analyze.sh` | Verificação independente com ffmpeg (ebur128 true peak, astats, espectrograma, MP3/M4A). |
| `tools/build-player.mjs` | Gera `dist/<id>/index.html` (leitor) a partir de `player/template.html`. |
| `tools/mcp-test.py` | Teste real de servidores MCP remotos (initialize → tools/list → tools/call). |
| `.mcp.json` | Servidores MCP: music-studio, djopus (remotos, grátis) e strudel-live (stdio, local). |

## Processo (compor → reproduzir → exportar → analisar → corrigir → melhorar)

1. **Compor**: escolhe BPM, tom, forma em compassos (múltiplos de 8) e escreve `songs/<id>.strudel.js` (+ `songs/<id>.js` se quiseres master Forja) e `songs/<id>.meta.json`.
2. **Validar Strudel**: `node tools/strudel-test.mjs songs/<id>.strudel.js 30` → zero erros e eventos certos por secção.
3. **Exportar**:
   - Forja: `node tools/render.mjs songs/<id>.js` (≈ 1,5 min para 3 min de música).
   - Strudel: `node tools/strudel-test.mjs songs/<id>.strudel.js <duração+5>` e depois
     `node tools/master.mjs renders/<id>.strudel-capture.wav renders/<id>` e `tools/analyze.sh renders/<id>.wav`.
4. **Analisar** (alvos por defeito para música de clube/big beat):
   - Loudness integrado **-9 LUFS ±0,5** (streaming: -14; o normalizador baixa, não estraga)
   - True peak **≤ -1,5 dBTP** no WAV (o MP3 sobe ~0,3–0,5 dB; confirma no relatório do analyze.sh)
   - **0 amostras em clipping**, DC < 1e-4
   - LRA 4–8 LU (secções com dinâmica), PLR 7–10 dB
   - Bandas: sub/graves 8–12 dB acima dos médios; se a diferença > 14 dB vai soar abafado no telemóvel
   - Correlação estéreo 0,6–0,95 nos médios/agudos; graves (<120 Hz) sempre mono
5. **Corrigir**: ajusta volumes de bus, EQ, envios e alvo do master; re-renderiza; compara relatórios.
6. **Melhorar**: ouve a estrutura (espectrograma `renders/<id>.spectrum.png`), verifica transições e energia por secção (short-term LUFS).
7. **Publicar**: `node tools/build-player.mjs <id>` → publica `dist/<id>/index.html` + `<id>.mp3` como artifact; dá o link Strudel e o link do artifact.

## Regras de Strudel aprendidas nos testes (strudel.cc, dez. 2026)

- **Rótulos começados por `S` maiúsculo são SOLO** (`SNARE:` silencia tudo o resto). `_nome:` = mute. Usa rótulos em minúsculas.
- **Strings JS em aspas simples NÃO são mini-notação** no strudel.cc atual. Gera padrões com `mini('<1 0 …>')`. Aspas duplas e crases são mini-notação.
- `duckorbit` falha com "target orbit does not exist" se a orbit ainda não tocou: cria-a no 1.º compasso (`warm:` com ganho 0,0001).
- A captura de áudio é PCM float via ScriptProcessor (sem perdas). Não uses MediaRecorder/Opus para medir picos: cria overshoots falsos de ~+1 dB.
- O validador em Node (`@strudel/*` v1.3) é mais permissivo que o strudel.cc: o teste final é sempre `tools/strudel-test.mjs`.
- Samples: o strudel.cc carrega de `strudel.b-cdn.net`; os `dirt-samples` vêm do GitHub (`samples('github:tidalcycles/dirt-samples')`). Breaks úteis: `breaks152` (Amen, 3 compassos, usa `.slice(48, …)`), `breaks157`, `breaks165`, `amencutup`.
- **Picos reais no strudel.cc**: o `distort` por voz satura antes do ganho; só `.postgain()` escala linearmente. Usa uma constante `MASTER` aplicada com `.postgain(MASTER)` em todas as camadas e mede com `tools/clipmap.py` (pico < 0,95).
- **Bombos em camadas (808+909) criam crest factor alto** (~19 dB) e tornam -9 LUFS inalcançável sem esmagar; um só bombo bem saturado é melhor. O `.compressor()` por voz quase não reduz picos.
- `tools/master.mjs` limita a redução de ganho a 8 dB; se o alvo for inalcançável, aceita o resultado (ex.: -13 LUFS, alvo de streaming) e regista-o em `meta.json`.
- Link: `https://strudel.cc/#` + `encodeURIComponent(base64(utf8(código)))`.

## Receitas de som

| Pedido | Forja (`studio/engine.js`) | Strudel |
|---|---|---|
| Sidechain | `S.duck(bus, t, depth)` em cada bombo | `.duckorbit("2:3").duckattack(.15).duckdepth(.8)` no kick; baixo/synths em `.orbit(2/3)` |
| Compressão | bus `comp: [thr, ratio, atk, rel]` | `.compressor("-20:4:10:.002:.1")` |
| Saturação | bus `sat: ['tube'|'tape'|'fold', drive, mix]` | `.distort("2.5:.5")`, `.shape(.4)`, `.coarse(4)`, `.crush(6)` |
| EQ | bus `hp`, `lp`, `eq: [[type,f,q,gain]]` | `.hpf() .lpf() .lpq() .bpf()` |
| Reverb / delay | envios `rev`, `dly` | `.room(.4).size(4)` · `.delay(.3).delaytime(.3).delayfeedback(.4)` |
| Síntese FM | `S.fm(bus,t,midi,dur,{ratio,index})` | `.fm(4).fmh(3.5).fmdecay(.1)` |
| Reese | `S.reese(...)` (4 serras desafinadas + filtro + tube) | `.s("supersaw").unison(4).detune(.35).lpf(..).lpenv(3).distort(..)` |
| Sub-bass | `S.sub(...)` (seno + 2.º harmónico leve) | `.s("sine").lpf(110)` |
| Supersaw | `S.supersaw(bus,t,[notas],dur,{spread})` | `.s("supersaw").unison(7).detune(.4).spread(.9)` |
| Automação | `S.ramp(param, [[t,v],…], 'exp')` | `curve(b => …)` por compasso, ou `saw.range(a,b).slow(n)` |
| Transição | `S.riser`, `S.impact`, rolo de tarola, crash | `s("white")` com `hpf(saw…)`, `s("sd*16")` com ganho a subir |

Técnicas de live coding (estudadas no código público da DJ_Dave): camadas com nome (`bass:`, `drums:`),
`_` para mutar, `._punchcard()`/`._scope()` para ver cada camada, samples picados com `.chop()/.slice()/.striate()`
e `.loopAt()/.fit()`, `pick()` para trocar variações, `.lpenv()` + `.lpq()` para ataques de filtro, `.ply()` para
acelerar e `sometimesBy`/`almostNever` para variações aleatórias. Detalhes em `docs/referencias.md`.

## Integrações MCP

- **music-studio** (`https://music-studio.linxule.com/mcp`): grátis, sem conta. 10 ferramentas (play-live-pattern, create-share-link, get-strudel-guide…). Testado com `tools/mcp-test.py`.
- **djopus** (`https://play.djopus.party/mcp`): grátis, sem conta. 23 ferramentas (write, play, compose, validate…). O som toca numa aba do browser do utilizador (`/s/<id>`). Testado.
- **strudel-live** (`npx @williamzujkowski/live-coding-music-mcp`): stdio, precisa de Node e Chromium locais (funciona em sessões Claude Code na nuvem; não no telemóvel). `GEMINI_API_KEY` opcional, só em `.env`.
- No **Claude mobile**: Definições → Conectores → Adicionar conector personalizado → colar o URL do music-studio e/ou djopus.

## Credenciais e custos

- Nunca versionar chaves: `.env` está no `.gitignore`; usar `.env.example` como modelo.
- Todas as integrações atuais são gratuitas. **Pede autorização antes de contratar ou ativar qualquer serviço pago.**

## Comandos reutilizáveis

`/nova-musica`, `/render`, `/analisar`, `/masterizar`, `/publicar-musica` em `.claude/commands/`.
