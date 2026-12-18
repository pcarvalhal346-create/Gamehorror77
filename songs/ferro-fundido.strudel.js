// FERRO FUNDIDO — big beat industrial · 140 BPM · Mi menor / frígio
// Versão Strudel (strudel.cc). 1 ciclo = 1 compasso. 96 compassos ≈ 2:45.
// Secções: Intro 0 | Build 8 | Drop A 16 | Break 32 | Drop B 48 | Ponte 64 | Drop C 72 | Outro 88
// Rótulos em minúsculas: no strudel.cc, 'S…:' maiúsculo = SOLO e '_nome:' = MUTE.
// Orbits = buses: 1 bateria · 2 baixo (sidechain) · 3 synths (sidechain) · 4 pads/fx
setcpm(140/4)

const BARS = 96
// Fader mestre partilhado por todas as camadas: 0.78 ≈ -2,2 dB mantém os drops abaixo de 0 dBFS no strudel.cc
const MASTER = .78
// on([a,b],…) → máscara de arranjo de 96 compassos ("1" toca, "0" silêncio)
const on = (...r) => mini('<' + Array.from({length: BARS}, (_, b) =>
  r.some(([a, z]) => b >= a && b < z) ? 1 : 0).join(' ') + '>')  // mini() obrigatório
const DROPS = [[16,32],[48,64],[72,88]]
const ROOTS = "<e1 e1 c1 c1 d1 d1 f1 f1>"           // 2 compassos por acorde: Em C D F (bII frígio)
const PADS  = "<[e3,g3,b3,e4]!2 [c3,e3,g3,c4]!2 [d3,f#3,a3,d4]!2 [f3,a3,c4,f4]!2>"

// cria as orbits 2 e 3 desde o 1.º compasso (o duckorbit do kick precisa que existam)
warm: note("c2 c2").s("sine").gain(.0001).postgain(MASTER).orbit("2 3").mask(on([0,9]))

// ── BATERIA ───────────────────────────────────────────────
kick: s("<[bd ~ ~ ~ ~ ~ bd ~ ~ ~ bd ~ ~ ~ ~ ~] [bd ~ ~ bd ~ ~ ~ ~ bd ~ bd ~ ~ ~ ~ ~]>")
  .bank("RolandTR909").distort("2.5:.5").lpf(5000).gain(1.15)
  .duckorbit("2:3").duckattack(.18).duckdepth(".9:.7")       // sidechain do baixo e synths
  .mask(on([4,14],[40,46],[64,94],...DROPS)).postgain(MASTER).orbit(1)
  ._punchcard({height: 40})

snare: s("<[~ ~ ~ ~ sd ~ ~ sd ~ ~ ~ ~ sd ~ ~ sd] [~ ~ ~ ~ sd ~ ~ ~ ~ sd ~ ~ sd ~ sd ~]>")
  .bank("RolandTR909")
  .velocity("<[0 0 0 0 1 0 0 .3 0 0 0 0 1 0 0 .3] [0 0 0 0 1 0 0 0 0 .3 0 0 1 0 .55 0]>")
  .distort("1.5:.4").hpf(180).room(.15).postgain(MASTER).orbit(1)
  .mask(on([0,14],[42,46],[64,72],...DROPS,[88,96]))

clap: s("~ cp ~ cp").bank("RolandTR909").room(.3).gain(.6).postgain(MASTER).orbit(1)
  .mask(on(...DROPS))

roll: s("sd*16").bank("RolandTR909").gain(saw.range(.2, 1).slow(2)).hpf(saw.range(200, 2000).slow(2))
  .mask(on([14,16],[46,48],[70,72])).postgain(MASTER).orbit(1)

hats: s("hh*16").bank("RolandTR909")
  .gain("[.35 .35 .7 .35]*4").sometimesBy(.1, x => x.ply(2))
  .hpf(6000).pan(sine.range(.35, .65).fast(2)).postgain(MASTER).orbit(1)
  .mask(on([2,14],[44,46],[72,92],[16,32],[48,64]))

open: s("~ ~ ~ ~ ~ ~ ~ oh").bank("RolandTR909").gain(.45).hpf(5000).postgain(MASTER).orbit(1)
  .mask(on(...DROPS))

metal: note("<e2 e2 g2 f2>").s("square").fm(6).fmh(3.71).fmdecay(.25).fmsustain(0)
  .struct("~ ~ ~ ~ ~ x ~ ~ ~ ~ ~ ~ ~ x ~ ~").decay(.3).sustain(0)
  .coarse(4).hpf(250).pan(.3).room(.4).delay(.25).delaytime(3/16*60/140*4).gain(.5).postgain(MASTER).orbit(4)
  .mask(on([24,32],[48,64],[72,90]))

// ── BAIXO: sub + Reese (orbit 2 = sidechain) ──────────────
sub: note(ROOTS).s("sine").struct("x ~ ~ x ~ ~ x ~ x ~ ~ x ~ ~ x ~")
  .decay(.25).sustain(.8).release(.05).lpf(120).gain(.95).postgain(MASTER).orbit(2)
  .mask(on([8,32],[48,96]))

reese: note(ROOTS).add(note(12)).s("supersaw").unison(4).detune(.35)
  .struct("x ~ ~ x ~ ~ x ~ x ~ ~ x ~ ~ x ~")
  .lpf(perlin.range(500, 1400).slow(4)).lpq(8).lpenv(3).lpdecay(.15)
  .distort("3:.45").hpf(110).decay(.2).sustain(.7).gain(.55).postgain(MASTER).orbit(2)
  .mask(on([8,15],[64,92],...DROPS))
  ._scope({height: 40})

// ── SYNTHS ────────────────────────────────────────────────
stab: note(PADS).add(note(12)).s("sawtooth").fm(7).fmh(3.5).fmdecay(.08)
  .struct("~ ~ x ~ ~ ~ ~ ~ ~ ~ x ~ ~ ~ ~ ~").decay(.12).sustain(0)
  .distort("2:.4").hpf(220).room(.25).delay(.3).delaytime(.32).delayfeedback(.4)
  .gain(.45).postgain(MASTER).orbit(3)
  .mask(on([12,14],...DROPS))

hook: note("<[e5 ~ ~ g5 ~ ~ b5 ~ a5 ~ ~ ~ g5 ~ f5 ~] [e5 ~ ~ g5 ~ ~ d6 ~ b5 ~ ~ ~ ~ ~ g5 ~]>")
  .add(note(on([80,88]).mul(12)))                     // oitava acima no fim do Drop C
  .s("supersaw").unison(7).detune(.4).spread(.9)
  .lpf(5500).lpenv(2).hpf(250).decay(.2).sustain(.7).release(.1)
  .room(.35).size(4).delay(.35).delaytime(.32).delayfeedback(.45)
  .gain(.5).postgain(MASTER).orbit(3)
  .mask(on([48,64],[72,88]))

pad: note(PADS).s("supersaw").unison(5).detune(.5).spread(1)
  .attack(.6).release(1.5).lpf(saw.range(1200, 4000).slow(16)).hpf(200)
  .room(.7).size(6).gain(.35).postgain(MASTER).orbit(4)
  .mask(on([32,48]))

bell: note(PADS.arp("0 1 2 3 2 1 0 3")).add(note(24)).s("sine").fm(2.5).fmh(3.5).fmdecay(.6)
  .decay(.4).sustain(.1).delay(.5).delaytime(.32).delayfeedback(.5).room(.6)
  .pan(perlin.range(.2, .8)).gain(.3).postgain(MASTER).orbit(4)
  .mask(on([32,48]))

siren: note("a5").s("square").vib("1.2:12").lpf(1500).bpf(1200)
  .attack(.4).release(.8).gain(.12).room(.5).postgain(MASTER).orbit(4)
  .mask(on([2,6],[66,70]))

riser: s("white").gain(saw.range(0, .45).slow(2)).hpf(saw.range(300, 8000).slow(2))
  .attack(0).release(.1).postgain(MASTER).orbit(4)
  .mask(on([6,8],[14,16],[30,32],[46,48],[70,72]))
