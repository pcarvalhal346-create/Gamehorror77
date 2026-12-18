---
description: Grava uma música Strudel do strudel.cc, masteriza a -9 LUFS / -1,5 dBTP e verifica com ffmpeg
argument-hint: <id> [segundos]
---
1. `node tools/strudel-test.mjs songs/<id>.strudel.js <segundos da música + 5>` (background; confirma zero erros).
2. `node tools/master.mjs renders/<id>.strudel-capture.wav renders/<id> --lufs -9 --tp -1.5`
3. `tools/analyze.sh renders/<id>.wav` e confirma que o ffmpeg concorda (±0,2 LU) e que o MP3 fica ≤ -1,0 dBTP.
Argumentos: $ARGUMENTS
