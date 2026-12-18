---
description: Analisa um ficheiro de áudio (LUFS, true peak, clipping, espectro) e propõe correções
argument-hint: <caminho do áudio>
---
1. `tools/analyze.sh $ARGUMENTS` (se for WAV) ou `node tools/master.mjs $ARGUMENTS /tmp/x --lufs 0` só para ler o relatório pré-master.
2. Abre o espectrograma `.spectrum.png` e descreve a estrutura (secções, densidade, buracos de frequência).
3. Compara com os alvos do CLAUDE.md e lista correções concretas (bus, dB, Hz, envio), por ordem de impacto.
