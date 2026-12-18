---
description: Gera a página do leitor e publica-a como artifact, entregando links para iPhone
argument-hint: <id>
---
1. `node tools/build-player.mjs $ARGUMENTS`
2. Publica com `publish_files`: `dist/$ARGUMENTS/index.html` como `index.html` e `dist/$ARGUMENTS/$ARGUMENTS.mp3` (se já existir artifact para esta música, republica com o mesmo slug; os slugs estão em `docs/publicados.md`).
3. Regista o slug/URL em `docs/publicados.md`.
4. Entrega: link do artifact, link Strudel (`renders/$ARGUMENTS.strudel-url.txt`) e o que não foi testado.
