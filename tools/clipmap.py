#!/usr/bin/env python3
"""Mapa de clipping por compasso de uma captura. Uso: python3 tools/clipmap.py <audio> <bpm>"""
import sys, array, subprocess
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-f', 'f32le', '-ac', '2', '-ar', '44100', '-'], capture_output=True).stdout
a = array.array('f'); a.frombytes(raw); n = len(a) // 2; s0 = 0
while s0 < n and abs(a[2 * s0]) < 1e-4: s0 += 1
bar = 44100 * 240 / float(sys.argv[2]); pk = {}
for i in range(s0, n, 2):
    b = int((i - s0) / bar); v = max(abs(a[2 * i]), abs(a[2 * i + 1])); pk[b] = max(pk.get(b, 0), v)
over = {b: round(v, 2) for b, v in pk.items() if v >= 1.0}
print('pico máximo:', round(max(pk.values()), 3), '| compassos acima de 0 dBFS:', len(over), dict(list(over.items())[:20]))
# crest (pico/RMS) global: dança masterizável fica tipicamente em 9–14 dB
import math
x = a[2 * s0:]; rms = math.sqrt(sum(v * v for v in x) / max(1, len(x)))
print('crest global: %.1f dB (pico %.3f, RMS %.1f dBFS)' % (20 * math.log10(max(abs(v) for v in x) / (rms + 1e-12)), max(abs(v) for v in x), 20 * math.log10(rms + 1e-12)))
