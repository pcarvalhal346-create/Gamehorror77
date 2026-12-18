---
description: Compõe uma música nova (Strudel + opcional master Forja), testa, masteriza e entrega os links
argument-hint: <estilo, BPM, tom, referências>
---
Cria uma música original a partir de: $ARGUMENTS

Segue o processo do CLAUDE.md:
1. Define BPM, tom, progressão, forma em compassos (múltiplos de 8, 2:30–4:00) e o papel de cada camada.
   Se houver uma referência, estuda a construção (energia por secção, timbres, ritmo) e NÃO copies melodias, letras ou samples dela.
2. Escreve `songs/<id>.strudel.js` (rótulos em minúsculas, `mini()` nas máscaras, `warm:` para as orbits com duck) e `songs/<id>.meta.json`.
3. `node tools/strudel-test.mjs songs/<id>.strudel.js 30` até haver zero erros e eventos corretos por secção.
4. Grava a música inteira, masteriza e analisa (`/masterizar <id>`), corrige o que estiver fora dos alvos.
5. `/publicar-musica <id>` e entrega o link Strudel, o link do leitor e o que não foi testado.
