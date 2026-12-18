#!/usr/bin/env bash
# Verificação independente com ffmpeg (EBU R128 / true peak) + MP3/M4A para iPhone.
# Uso: tools/analyze.sh renders/<id>.wav
set -euo pipefail
WAV="$1"; BASE="${WAV%.wav}"
echo "== ffmpeg ebur128 (verificação independente) =="
ffmpeg -hide_banner -nostats -i "$WAV" -filter_complex "ebur128=peak=true:framelog=quiet" -f null - 2>&1 \
  | sed -n '/Summary:/,$p' | tee "$BASE.ebur128.txt"
echo "== ffmpeg astats (clipping / DC / crest) =="
ffmpeg -hide_banner -nostats -i "$WAV" -af "astats=measure_overall=Peak_level+RMS_level+Crest_factor+DC_offset+Number_of_samples:measure_perchannel=none" -f null - 2>&1 \
  | grep -E "Overall|Peak level|RMS level|Crest|DC offset" | tee "$BASE.astats.txt"
ffmpeg -hide_banner -loglevel error -y -i "$WAV" -codec:a libmp3lame -b:a 320k "$BASE.mp3"
ffmpeg -hide_banner -loglevel error -y -i "$WAV" -codec:a aac -b:a 256k "$BASE.m4a"
ffmpeg -hide_banner -loglevel error -y -i "$WAV" -lavfi "showspectrumpic=s=1200x500:legend=1:scale=log" "$BASE.spectrum.png"
ffmpeg -hide_banner -loglevel error -y -i "$WAV" -filter_complex "showwavespic=s=1200x240:split_channels=1:colors=#ff5a1f|#ffb38a" "$BASE.wave.png"
echo "== Ficheiros =="; ls -la "$BASE".*
echo "== True peak pós-codificação MP3 (o MP3 pode criar overs) =="
ffmpeg -hide_banner -nostats -i "$BASE.mp3" -filter_complex "ebur128=peak=true:framelog=quiet" -f null - 2>&1 | grep -A2 "True peak" | tail -2
