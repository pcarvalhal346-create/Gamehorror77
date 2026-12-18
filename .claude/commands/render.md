---
description: Renderiza uma música do motor Forja (WAV 24-bit, MP3, M4A, relatório)
argument-hint: <id>
---
Corre `node tools/render.mjs songs/$ARGUMENTS.js` (demora ~1,5 min por 3 min de música; usa timeout ≥ 300 s).
Resume: LUFS integrado, true peak (WAV e MP3), clipping, LRA, PLR, correlação e bandas, comparando com os alvos do CLAUDE.md.
