/* "Ferro Fundido" — big beat industrial, 140 BPM, Mi menor (com bII frígio).
 * Forma (compassos): Intro 0–8 | Build 8–16 | Drop A 16–32 | Break 32–48 |
 *                    Drop B 48–64 | Ponte 64–72 | Drop C 72–88 | Outro 88–96
 */
(function (root) {
  'use strict';
  const song = {
    id: 'ferro-fundido', title: 'Ferro Fundido', genre: 'Big beat industrial', bpm: 140, key: 'E minor / frígio',
    bars: 96, tail: 4,
    master: { targetLUFS: -9, ceilingTP: -1.5 },   // -1.5 dBTP: margem para MP3/AAC
    sections: [['Intro', 0], ['Build', 8], ['Drop A', 16], ['Break', 32], ['Drop B', 48], ['Ponte', 64], ['Drop C', 72], ['Outro', 88]],
    build,
  };

  // Progressão (1 acorde por 2 compassos): Em – C – D – F (bII frígio = tensão industrial)
  const ROOTS = [28, 24, 26, 29];                        // E1 C1 D1 F1 (sub)
  const PADS = [[52, 55, 59, 64], [48, 52, 55, 60], [50, 54, 57, 62], [53, 57, 60, 65]];
  const chordAt = (bar) => Math.floor(bar / 2) % 4;

  // Breakbeat de 2 compassos (passos de 1/16): [passo, vel]
  const KICK = [[[0, 1], [6, 0.9], [10, 1]], [[0, 1], [3, 0.8], [8, 0.9], [10, 1]]];
  const SNARE = [[[4, 1], [7, 0.28], [12, 1], [15, 0.3]], [[4, 1], [9, 0.3], [12, 1], [14, 0.55]]];
  // Baixo (passo, duração em passos, oitava/semitom relativo)
  const BASS = [[0, 3, 0], [3, 2, 0], [6, 2, 12], [8, 3, 0], [11, 2, 0], [14, 2, 7]];
  const STABS = [2, 10];
  // Gancho do lead (2 compassos = 32 passos): [passo, dur, midi]
  const HOOK = [[0, 3, 76], [3, 3, 79], [6, 2, 83], [8, 4, 81], [12, 2, 79], [14, 2, 77],
                [16, 3, 76], [19, 3, 79], [22, 2, 86], [24, 6, 83], [30, 2, 79]];

  function build(S) {
    const { bar, step } = S;
    const at = (b, s = 0) => bar(b) + step(s);

    // ---- buses (EQ, compressão, saturação, envios) ----
    const drums = S.bus('drums', { hp: 30, eq: [['peaking', 60, 1, 2], ['peaking', 450, 1, -3], ['highshelf', 8000, 0.7, 2]],
      comp: [-18, 4, 0.006, 0.12, 4], sat: ['tube', 3, 0.45], db: 0, rev: 0.12, sweep: true });
    const kickB = S.bus('kick', { hp: 25, comp: [-10, 3, 0.01, 0.1], db: 0 });
    const hats = S.bus('hats', { hp: 5000, db: -6, pan: 0.1, rev: 0.08, wide: 9 });
    const perc = S.bus('perc', { hp: 200, sat: ['fold', 2, 0.35], db: -8, pan: -0.15, rev: 0.3, dly: 0.18, wide: 13 });
    const sub = S.bus('sub', { lp: 120, comp: [-12, 3, 0.02, 0.2], db: -7.5 });
    const reese = S.bus('reese', { hp: 100, eq: [['peaking', 900, 1, 2]], comp: [-20, 4, 0.005, 0.1], sat: ['tube', 2.5, 0.5], db: -8, sweep: true });
    const stab = S.bus('stab', { hp: 220, db: -9, rev: 0.25, dly: 0.25, wide: 17 });
    const lead = S.bus('lead', { hp: 250, eq: [['peaking', 3000, 1, 1.5]], comp: [-16, 3, 0.01, 0.15], db: -9, rev: 0.32, dly: 0.25, sweep: true, wide: 11 });
    const pad = S.bus('pad', { hp: 200, db: -11, rev: 0.5, wide: 21 });
    const bell = S.bus('bell', { hp: 400, db: -13, pan: -0.1, rev: 0.4, dly: 0.4, wide: 15 });
    const fx = S.bus('fx', { hp: 120, db: -10, rev: 0.35, wide: 7 });
    const sidechained = [sub, reese, stab, lead, pad, bell];

    // ---- blocos ----
    function drumBar(b, o = {}) {
      const v = b % 2;
      if (o.kick !== false) KICK[v].forEach(([s, vel]) => {
        const t = at(b, s);
        S.kick(kickB, t, { drive: o.hard ? 3 : 2.2 });
        sidechained.forEach((bus) => S.duck(bus, t, bus === sub ? 0.95 : 0.75));
        if (vel < 0.9 && o.hard) S.metal(perc, t, { freq: 90, ratio: 2.41, index: 400, decay: 0.15, vel: 0.3 });
      });
      if (o.snare !== false) SNARE[v].forEach(([s, vel]) => { S.snare(drums, at(b, s), { vel }); if (vel > 0.9) S.clap(drums, at(b, s), { vel: 0.5 }); });
      if (o.hats !== false) {
        const sixteen = o.hats === 16;
        for (let s = 0; s < 16; s += sixteen ? 1 : 2) {
          const open = s === 14 && v === 1;
          S.hat(hats, at(b, s), { vel: open ? 0.5 : (s % 4 === 2 ? 0.7 : 0.35), open });
        }
      }
      if (o.metal) [5, 13].forEach((s) => S.metal(perc, at(b, s), { freq: 160 + (b % 4) * 7, ratio: 3.71, index: 1100, decay: 0.3, vel: 0.45 }));
    }
    function snareRoll(b0, bars) {
      const n = bars * 16;
      for (let i = 0; i < n; i++) {
        const div = i < n / 2 ? 2 : 1;      // colcheias → semicolcheias
        if (i % div) continue;
        S.snare(drums, at(b0, i), { vel: 0.25 + 0.75 * (i / n), decay: 0.12 });
      }
    }
    function bassBar(b, o = {}) {
      const c = chordAt(b), r = ROOTS[c];
      BASS.forEach(([s, d, off], i) => {
        const t = at(b, s), dur = step(d) * 0.95;
        S.sub(sub, t, r + (off === 12 ? 0 : off), dur, { vel: 0.85 });
        if (o.reese !== false) S.reese(reese, t, r + 12 + off, dur, { cutoff: o.cutoff || 700, envAmt: o.envAmt ?? 2200, drive: o.drive || 2.5, fold: o.fold, detune: 22, q: 5, lfoDepth: o.lfo ?? 300 });
      });
    }
    function stabBar(b) {
      const ch = PADS[chordAt(b)];
      STABS.forEach((s) => ch.slice(0, 3).forEach((m) => S.fm(stab, at(b, s), m + 12, step(1.5), { ratio: 3.5, index: 7, indexDecay: 0.08, decay: 0.08, sustain: 0.1, drive: 2.5, vel: 0.35 })));
    }
    function hookBars(b, octave = 0, o = {}) {
      HOOK.forEach(([s, d, m]) => S.supersaw(lead, at(b, s), [m + octave, m + octave - 12], step(d) * 0.9, { cutoff: o.cutoff || 5200, spread: 26, vel: 0.55 }));
    }
    function padBar(b, o = {}) { if (b % 2 === 0) S.supersaw(pad, at(b), PADS[chordAt(b)], bar(2) * 0.97, { attack: 0.6, release: 1.2, cutoff: o.cutoff || 2500, filterTo: o.filterTo, spread: 30, vel: 0.5 }); }
    function bellBar(b) {
      const ch = PADS[chordAt(b)];
      for (let s = 0; s < 16; s += 2) S.fm(bell, at(b, s), ch[(s / 2) % 4] + 24, step(1), { ratio: 3.5, index: 2.5, indexDecay: 0.6, decay: 0.4, sustain: 0.2, release: 0.4, vel: 0.25 });
    }
    function transition(b, bars = 2) {   // riser + rolo + filtro, impacto no compasso seguinte
      S.riser(fx, bar(b), bar(bars), { vel: 0.55 });
      snareRoll(b, bars);
      S.impact(fx, bar(b + bars), { vel: 0.35 });
      S.crash(hats, bar(b + bars), { vel: 0.6 });
    }

    // ===== INTRO 0–8: breakbeat filtrado a abrir, sirene, metal =====
    S.ramp(drums.sweep.frequency, [[0, 400], [bar(7.5), 6000], [bar(8), 20000]], 'exp');
    for (let b = 0; b < 8; b++) {
      drumBar(b, { kick: b >= 4, hats: b >= 2 });
      if (b % 2 === 0) S.metal(perc, at(b, 0), { freq: 110, ratio: 1.41, index: 700, decay: 1.2, vel: 0.5 });
      S.sub(sub, at(b), ROOTS[0], bar(1) * 0.9, { vel: 0.5 });
    }
    S.siren(fx, bar(2), bar(4), { vel: 0.1 });
    S.riser(fx, bar(6), bar(2), { vel: 0.4 });

    // ===== BUILD 8–16: entra o Reese (filtro a abrir), stabs FM =====
    S.ramp(reese.sweep.frequency, [[bar(8), 300], [bar(15), 3000], [bar(16), 20000]], 'exp');
    for (let b = 8; b < 14; b++) { drumBar(b, { hats: 16 }); bassBar(b); if (b >= 12) stabBar(b); }
    for (let b = 14; b < 16; b++) { bassBar(b, { reese: b === 14 }); }
    transition(14, 2);

    // ===== DROP A 16–32 =====
    for (let b = 16; b < 32; b++) { drumBar(b, { hats: 16, metal: b >= 24, hard: true }); bassBar(b); stabBar(b); }
    S.crash(hats, bar(24), { vel: 0.4 });
    S.riser(fx, bar(30), bar(2), { vel: 0.35 });

    // ===== BREAK 32–48: pads supersaw, sinos FM, sub, kick filtrado regressa =====
    S.impact(fx, bar(32), { vel: 0.3, dur: 3 });
    S.ramp(drums.sweep.frequency, [[bar(32), 20000], [bar(40), 600], [bar(46), 3000], [bar(48), 20000]], 'exp');
    for (let b = 32; b < 48; b++) {
      padBar(b, { cutoff: 1200 + (b - 32) * 180 });
      bellBar(b);
      if (b % 2 === 0) S.sub(sub, at(b), ROOTS[chordAt(b)], bar(2) * 0.95, { vel: 0.6 });
      if (b >= 40 && b < 46) drumBar(b, { snare: b >= 42, hats: b >= 44 ? 16 : 8 });
    }
    transition(46, 2);

    // ===== DROP B 48–64: tudo + gancho supersaw =====
    S.ramp(lead.sweep.frequency, [[bar(48), 20000]]);
    for (let b = 48; b < 64; b++) {
      drumBar(b, { hats: 16, metal: true, hard: true }); bassBar(b, { cutoff: 900 }); if (b % 4 >= 2) stabBar(b);
      if (b % 2 === 0) hookBars(b);
    }
    // throw de delay no fim de frase
    S.ramp(lead.sendD.gain, [[bar(55), 0.22], [bar(55.5), 0.7], [bar(56), 0.22], [bar(63), 0.22], [bar(63.5), 0.8], [bar(64), 0.22]]);

    // ===== PONTE 64–72: meio-tempo, Reese wavefolder a solo, sirene =====
    S.impact(fx, bar(64), { vel: 0.4 });
    for (let b = 64; b < 72; b++) {
      const t = at(b);
      S.kick(kickB, t, { drive: 3, decay: 0.6 }); sidechained.forEach((bus) => S.duck(bus, t, 0.8, S.spb));
      S.snare(drums, at(b, 8), { vel: 1, decay: 0.35 }); S.clap(drums, at(b, 8), { vel: 0.6 });
      S.metal(perc, at(b, 12), { freq: 95, ratio: 2.76, index: 1500, decay: 0.6, vel: 0.4 });
      bassBar(b, { fold: true, drive: 1.6, cutoff: 500, envAmt: 3500, lfo: 900 });
      for (let s = 0; s < 16; s += 4) S.hat(hats, at(b, s + 2), { vel: 0.5 });
    }
    S.siren(fx, bar(66), bar(4), { vel: 0.14, rate: 2.33 });
    S.ramp(reese.sweep.frequency, [[bar(64), 20000], [bar(68), 1500], [bar(71), 600], [bar(72), 20000]], 'exp');
    transition(70, 2);

    // ===== DROP C 72–88: final, gancho uma oitava acima, energia máxima =====
    for (let b = 72; b < 88; b++) {
      drumBar(b, { hats: 16, metal: true, hard: true }); bassBar(b, { cutoff: 1000, drive: 3 }); stabBar(b);
      if (b % 2 === 0) hookBars(b, b >= 80 ? 12 : 0, { cutoff: 7000 });
      if (b % 4 === 0) S.crash(hats, at(b), { vel: 0.3 });
    }

    // ===== OUTRO 88–96: desmontagem, filtro a fechar, impacto final =====
    S.ramp(drums.sweep.frequency, [[bar(88), 20000], [bar(95.5), 300]], 'exp');
    S.ramp(reese.sweep.frequency, [[bar(88), 20000], [bar(92), 400]], 'exp');
    for (let b = 88; b < 96; b++) {
      drumBar(b, { hats: b < 92 ? 16 : 8, kick: b < 94, metal: b < 90 });
      if (b < 92) bassBar(b);
      if (b % 2 === 0) S.metal(perc, at(b, 0), { freq: 110, ratio: 1.41, index: 700, decay: 1.2, vel: 0.4 });
    }
    S.impact(fx, bar(96), { vel: 0.5, dur: 3.5 });
    S.crash(hats, bar(96), { vel: 0.5, decay: 3 });
  }

  (root.ForjaSongs = root.ForjaSongs || {})[song.id] = song;
})(typeof window !== 'undefined' ? window : globalThis);
