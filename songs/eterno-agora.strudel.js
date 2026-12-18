// ETERNO AGORA — breakbeat / big beat rave · 150 BPM · Fá menor
// Original, inspirada na CONSTRUÇÃO de "We Live Forever" (The Prodigy, No Tourists, 2018):
// riff de synth "desvairado" em cascata, breaks a chocalhar, baixo distorcido,
// tensão constante e drops que voltam com mais camadas. Nenhuma melodia, letra ou sample do original.
// Secções (compassos): Intro 0 | Provocação 8 | Build 16 | Drop 1 24 | Break 40 | Build 2 56 | Drop 2 64 | Outro 88
// Rótulos em minúsculas (no strudel.cc 'S…:' maiúsculo = SOLO, '_nome:' = MUTE).
samples('github:tidalcycles/dirt-samples')
setcpm(150/4)

const BARS = 96
// Fader mestre (à DJ_Dave: postgain partilhado). 0.45 ≈ -6,9 dB: mantém o pico dos drops < 0 dBFS no strudel.cc (medido em PCM sem perdas)
const MASTER = .45
const on = (...r) => mini('<' + Array.from({length: BARS}, (_, b) =>
  r.some(([a, z]) => b >= a && b < z) ? 1 : 0).join(' ') + '>')
// curva de automação: um valor por compasso, calculado por função
const curve = (f) => mini('<' + Array.from({length: BARS}, (_, b) => +f(b).toFixed(2)).join(' ') + '>')
const DROPS = [[24,40],[64,88]]
const lerp = (b, a, z, v0, v1) => v0 + (v1 - v0) * Math.min(1, Math.max(0, (b - a) / (z - a)))

// Progressão i – VII – VI – V (cadência andaluza, V maior = Dó maior), 2 compassos por acorde
const ROOTS = "<f1 f1 eb1 eb1 db1 db1 c1 c1>"
const CHORDS = "<[f3,ab3,c4]!2 [eb3,g3,bb3]!2 [db3,f3,ab3]!2 [c3,e3,g3]!2>"
// Riff em cascata: arpejos descendentes a semicolcheias, um por acorde
const RIFF = "<[f5 c5 ab4 f4 c5 ab4 f4 c4 ab4 f4 c4 ab3 c5 ab4 f4 c4]!2 [eb5 bb4 g4 eb4 bb4 g4 eb4 bb3 g4 eb4 bb3 g3 bb4 g4 eb4 bb3]!2 [db5 ab4 f4 db4 ab4 f4 db4 ab3 f4 db4 ab3 f3 ab4 f4 db4 ab3]!2 [c5 g4 e4 c4 g4 e4 c4 g3 e4 c4 g3 e3 g4 e4 c4 bb3]!2>"

// cria as orbits 2 e 3 desde o início (o duckorbit do kick precisa delas)
warm: note("c2 c2").s("sine").gain(.0001).postgain(MASTER).orbit("2 3").mask(on([0,17]))

// ── BATERIA ───────────────────────────────────────────────
// Amen picado: 48 fatias (3 compassos), reordenadas a cada compasso = "clattering"
amen: s("breaks152")
  .slice(48, "<[0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15] [16 17 18 19 4 5 22 23 24 25 26 27 12 13 30 31] [0 1 2 3 4 5 6 7 32 33 34 35 12 13 14 15] [16 17 18 19 4 5 22 23 24 25 26 27 4 5 4 [4 5]]>")
  .speed(150/152).cut(1)
  .lpf(curve(b => b < 8 ? lerp(b, 0, 8, 300, 6000) : b >= 88 ? lerp(b, 88, 96, 8000, 400) : 14000))
  .hpf(curve(b => b >= 40 && b < 56 ? 800 : 60))
  // 4.ª variação (tarolas repetidas) mais baixa: evitava picos de +3 dBFS. O Amen fica fora do MASTER (nível medido sem clipping).
  .distort("1.8:.45").room(.08).gain("<.78 .78 .78 .5>").orbit(1)
  .mask(on([0,40],[48,96]))
  ._punchcard({height: 40})

kick: s("bd*2 [~ bd] [~ bd] ~ , ~ ~ ~ bd?").bank("RolandTR909")
  .distort("2.5:.5").lpf(6000).hpf(28).gain(.9)
  .duckorbit("2:3").duckattack(.15).duckdepth(".85:.6")
  .postgain(MASTER).orbit(1).mask(on([16,40],[56,88]))

snare: s("~ sd ~ sd").bank("RolandTR909").distort("2:.5").hpf(200).room(.2).gain(.68).postgain(MASTER).orbit(1)
  .mask(on([16,40],[64,88]))

roll: s("sd*16").bank("RolandTR909")
  .gain(curve(b => [22,23,62,63].includes(b) ? .4 + (b % 2) * .4 : .8).mul(saw.range(.6, 1)))
  .ply("<1 2>").hpf(saw.range(300, 3000)).postgain(MASTER).orbit(1)
  .mask(on([22,24],[62,64]))

hats: s("[~ hh]*4, ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ oh ~").bank("RolandTR909")
  .gain(.62).hpf(6500).pan(sine.range(.25, .75).fast(3)).postgain(MASTER).orbit(1)
  .mask(on([24,40],[64,88]))

air: s("hh*16").bank("RolandTR909").gain("[.12 .2]*8").hpf(10000).pan(perlin.range(.2, .8)).postgain(MASTER).orbit(1)
  .mask(on(...DROPS))

crash: s("<cr ~ ~ ~ ~ ~ ~ ~>").bank("RolandTR909").gain(.55).room(.4).postgain(MASTER).orbit(1)
  .mask(on(...DROPS))

// ── BAIXO ────────────────────────────────────────────────
sub: note(ROOTS).s("sine").struct("x ~ x ~ x ~ x ~ x ~ x ~ x ~ x x")
  .decay(.2).sustain(.85).lpf(95).gain(1).postgain(MASTER).orbit(2)
  .mask(on([16,40],[56,88]))

bass: note(ROOTS).add(note("[12 0 12 0 0 12 0 12]")).s("sawtooth")
  .struct("x*8").lpf(curve(b => b < 24 ? lerp(b, 16, 24, 300, 1400) : 1100)).lpq(12)
  .lpenv(4).lpdecay(.1).distort("3.5:.4").hpf(90)
  .decay(.12).sustain(.4).gain(.42).postgain(MASTER).orbit(2)
  .mask(on([16,40],[64,88]))
  ._scope({height: 40})

// ── O RIFF "DESVAIRADO" ──────────────────────────────────
// supersaw com deriva de afinação (perlin) + vibrato rápido = instável, nervoso
riff: note(RIFF).add(note(perlin.range(-.25, .25).fast(2)))
  .add(note(curve(b => b >= 80 && b < 88 ? 12 : 0)))         // oitava acima no fim do Drop 2
  .s("supersaw").unison(6).detune(.6).spread(.8).vib("7:.15")
  .lpf(curve(b => b < 16 ? lerp(b, 8, 16, 500, 1600) : b < 24 ? lerp(b, 16, 24, 1600, 5000) : b >= 56 && b < 64 ? lerp(b, 56, 64, 800, 6000) : 6500))
  .lpenv(2).hpf(250).decay(.09).sustain(.5).release(.04)
  .distort("1.3:.35").delay(.2).delaytime(.3).delayfeedback(.35).room(.2)
  .ply(curve(b => b >= 60 && b < 64 ? 2 : 1))                // acelera no fim do Build 2
  .gain(.3).postgain(MASTER).orbit(3)
  .mask(on([8,40],[56,88]))

stab: note(CHORDS).add(note(12)).s("square").fm(3).fmh(2.01).fmdecay(.06)
  .struct("~ x ~ ~ ~ x ~ x").decay(.1).sustain(0).hpf(400)
  .room(.3).delay(.3).delaytime(.2).gain(.3).postgain(MASTER).orbit(3)
  .mask(on(...DROPS))

// ── BREAK: espaço e tensão ───────────────────────────────
pad: note(CHORDS).s("supersaw").unison(5).detune(.4).spread(1)
  .attack(1).release(2).lpf(curve(b => lerp(b, 40, 56, 700, 3500))).hpf(150)
  .room(.8).size(8).gain(.32).postgain(MASTER).orbit(4)
  .mask(on([40,56]))

halfriff: note(RIFF).slow(2).s("triangle").fm(1.5).fmh(3).decay(.3).sustain(.2)
  .delay(.5).delaytime(.4).delayfeedback(.55).room(.6).pan(perlin.range(.2, .8))
  .gain(.28).postgain(MASTER).orbit(4)
  .mask(on([44,56]))

subbreak: note(ROOTS).s("sine").struct("x ~ ~ ~").decay(1).sustain(.6).release(.6).lpf(100).gain(.7).postgain(MASTER).orbit(4)
  .mask(on([40,56]))

// ── FX / TRANSIÇÕES ──────────────────────────────────────
riser: s("white").gain(saw.range(0, .4).slow(2)).hpf(saw.range(400, 9000).slow(2))
  .attack(0).release(.1).postgain(MASTER).orbit(4)
  .mask(on([6,8],[22,24],[38,40],[54,56],[62,64]))

alarm: note("<c6 db6>/2").s("square").vib("3:3").lpf(2500).hpf(900)
  .struct("x ~ x ~").decay(.15).sustain(0).gain(.12).room(.4).postgain(MASTER).orbit(4)
  .mask(on([16,24],[56,62]))
