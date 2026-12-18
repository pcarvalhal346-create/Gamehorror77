// CÓDIGO ABERTO — rave/breakbeat live-coded · 145 BPM · Lá menor
// Original, no ESTILO de trabalho da DJ_Dave: camadas curtas com nome, uma variável de energia
// que escolhe (pick) o ritmo e o volume de todas as camadas, baixo empilhado com trans("[0,-12,7]"),
// 808 em camadas com clip curto, hats *32, breaks picados e voz picada com scrub + ply.
// Mexe nos sliders (filtro e voz) enquanto toca. Nenhum sample ou melodia dela foi usado.
// Secções: Intro 0 | Build 8 | Drop 16 | Break 32 | Build 48 | Drop 56 | Pico 72 | Outro 88
// Rótulos em minúsculas (no strudel.cc 'S…:' maiúsculo = SOLO, '_nome:' = MUTE).
samples('github:tidalcycles/dirt-samples')
setcpm(145/4)

// ── a alavanca: energia por compasso ─────────────────────
// 0 intro · 1 build · 2 break · 3 drop · 4 pico
const SECTIONS = [[0,0],[8,1],[16,3],[32,2],[48,1],[56,3],[72,4],[88,0]]
const level = (b) => SECTIONS.filter(([s]) => s <= b).pop()[1]
const ENERGY = mini('<' + Array.from({length: 96}, (_, b) => level(b)).join(' ') + '>')
const at = (...vals) => ENERGY.pick(vals)          // valor por nível de energia
const on = (...vals) => ENERGY.pick(vals.map(v => v > 0 ? 1 : 0))   // corta a camada onde o volume é 0 (poupa CPU)
const MASTER = .38                                 // fader mestre: pico ≈ 0,93 medido no strudel.cc (PCM sem perdas), margem para os elementos aleatórios

// macros ao vivo (no iPhone arrasta o slider no editor)
const lpf = slider(3200, 400, 9000)
const voxcut = slider(.7, .2, 1)

const CHORDS = "<[a3,c4,e4]!2 [f3,a3,c4]!2 [c3,e3,g3]!2 [e3,g#3,b3]!2>"
const ROOTS  = "<a1!2 f1!2 c2!2 e1!2>"

// cria as orbits 2 e 3 desde o início (para o duckorbit do kick)
warm: note("c2 c2").s("sine").gain(.0001).orbit("2 3")

// ── BATERIA ──────────────────────────────────────────────
kick: s("bd").bank("RolandTR808")
  .struct(at("~", "x ~ ~ ~ x ~ ~ ~ x ~ ~ ~ x ~ x x", "x ~ ~ ~ ~ ~ ~ ~ ~ ~ x ~ ~ ~ ~ ~", "x*4", "x*4"))
  .distort("1.3:.6").lpf(2500).compressor("-16:8:3:.001:.08").gain(.55)   // corpo longo do 808, transiente domado (crest)
  .duckorbit("2:3").duckattack(.12).duckdepth(".9:.65")
  .postgain(at(0, .9, .7, 1, 1).mul(MASTER)).mask(on(0, .9, .7, 1, 1)).orbit(1)
  ._punchcard({height: 40})

clap: s("~ cp").bank("[RolandTR808, RolandTR909]").fast(2).speed("[1, .85]").clip(.15).compressor("-18:6:3:.001:.05")
  .room(.25).gain(.35).postgain(at(0, .5, 0, 1, 1).mul(MASTER)).mask(on(0, .5, 0, 1, 1)).orbit(1)

hhc: s(at("~", "{hh!7 ~}%8", "{hh!15 ~}%16", "{hh!15 ~}%16", "hh*32"))
  .bank("RolandTR808").clip(.2).speed(.9).gain("[.8 .5 1 .5]*4")
  .pan(sine.range(.3, .7).fast(4)).postgain(at(.6, .8, .6, 1, 1).mul(MASTER)).mask(on(.6, .8, .6, 1, 1)).orbit(1)

breaks: s("breaks165").loopAt(1).chop(16)
  .ply(at(1, 1, 1, "<1 1 1 2>", "<1 2 1 [2 4]>"))
  .hpf(at(400, 200, 1200, 60, 60)).distort("1.2:.5").compressor("-20:4:4:.002:.08")
  .gain(.6).postgain(at(.5, .8, .45, .9, 1).mul(MASTER)).mask(on(.5, .8, .45, .9, 1)).orbit(1)
  ._punchcard({height: 40})

perc: s("psr:[12|24|25]").struct("x? ~ x ~ ~ x? ~ x ~ ~ x ~ x? ~ x ~")
  .speed(1.2).clip(.3).room(.3).pan(perlin.range(.2, .8)).gain(.5)
  .postgain(at(0, .6, .5, .8, 1).mul(MASTER)).mask(on(0, .6, .5, .8, 1)).orbit(4)

// ── BAIXO EMPILHADO (a assinatura) ───────────────────────
// 3 timbres × 3 transposições (uníssono, oitava abaixo, quinta) num só ritmo 3-3-4
bassline: note(ROOTS).add(note(12)).struct("x ~ ~ x ~ ~ x ~ ~ ~ x ~ ~ ~ x ~")
  .trans("[0, -12, 7]").sound("[sawtooth, square, supersaw]").unison(3)
  .attack(.008).decay(.22).sustain(.3).release(.1)   // ataque de 8 ms: 9 osciladores em fase criavam picos de +6 dB
  .compressor("-18:6:4:.003:.08")
  .lpf(at(400, 900, 600, 1800, 2600)).lpq(6).lpenv(at(1, 2, 1, 3, 4)).hpf(60)
  .gain(.22).postgain(at(0, .8, 0, 1, 1).mul(MASTER)).mask(on(0, .8, 0, 1, 1)).orbit(2)
  ._punchcard({height: 40})

sub: note(ROOTS).s("sine").struct("x ~ ~ x ~ ~ x ~ ~ ~ x ~ ~ ~ x ~")
  .attack(.004).decay(.5).sustain(.9).lpf(100).gain(1.25)
  .postgain(at(0, .7, .5, 1, 1).mul(MASTER)).mask(on(0, .7, .5, 1, 1)).orbit(2)

// ── MELODIA / HARMONIA ───────────────────────────────────
arp: note("<[a4 e5 c5 a5 e5 c5 b4 e5]!2 [f4 c5 a4 f5 c5 a4 g4 c5]!2 [c5 g5 e5 c6 g5 e5 d5 g5]!2 [e4 b4 g#4 e5 b4 g#4 d5 b4]!2>")
  .sound("square").decay(.1).sustain(0).lpf(lpf).lpq(4)
  .delay(.25).delaytime(3/16*60/145*4).delayfeedback(.35).pan(sine.range(.25, .75).slow(2))
  .gain(.9).postgain(at(.6, .9, .7, .8, 1).mul(MASTER)).mask(on(.6, .9, .7, .8, 1)).orbit(3)
  ._punchcard({height: 40})

pad: note(CHORDS).s("supersaw").unison(5).detune(.4).spread(1)
  .attack(.4).release(1.4).lpf(at(1200, 2000, 3500, 2500, 4500)).hpf(180)
  .room(.7).size(6).rfade(8).gain(.42).postgain(at(.6, .6, 1, .8, .9).mul(MASTER)).mask(on(.6, .6, 1, .5, .7)).orbit(4)

stab: note(CHORDS).add(note(12)).s("supersaw").unison(4).detune(.3)
  .struct("~ x ~ ~ ~ x ~ x").attack(.004).decay(.12).sustain(0).compressor("-20:4:4:.003:.1").hpf(300).lpf(6000)
  .room(.3).gain(.35).postgain(at(0, 0, 0, .9, 1).mul(MASTER)).mask(on(0, 0, 0, .9, 1)).orbit(3)

// ── VOZ PICADA (scrub + ply, como nos vídeos dela) ───────
vox: s("speechless:2").scrub("<0.15 0.6 0.35 0.8>").ply("<8 4 4 8>").clip(voxcut)
  .note("<a3 a3 c4 e3>").hpf(300).lpf(lpf).delay(.2).delaytime(.2).room(.4)
  .gain(.8).postgain(at(0, .5, .8, 0, .9).mul(MASTER)).mask(on(0, .5, .8, 0, .9)).orbit(4)
  ._punchcard({height: 30})

yeah: s("yeah:<3 7>").struct("<~ ~ ~ [~ ~ ~ x]>").speed(1.05).room(.5).delay(.3).delaytime(.3)
  .gain(.6).postgain(at(0, .7, 0, .8, .9).mul(MASTER)).mask(on(0, .7, 0, .8, .9)).orbit(4)

// ── TRANSIÇÕES ───────────────────────────────────────────
riser: s("white").gain(saw.range(0, .35).slow(4)).hpf(saw.range(400, 9000).slow(4))
  .attack(0).release(.1).postgain(at(0, 1, 0, 0, 0).mul(MASTER)).mask(on(0, 1, 0, 0, 0)).orbit(4)

crash: s("<cr ~ ~ ~>").bank("RolandTR909").gain(.5).room(.4)
  .postgain(at(0, 0, 0, 1, 1).mul(MASTER)).mask(on(0, 0, 0, 1, 1)).orbit(1)
