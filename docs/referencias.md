# Referências estudadas

## 1. DJ_Dave: como ela constrói as músicas no Strudel

Fontes: dois screenshots do TikTok dela (`@dj_dave__`: 149 vídeos, 201,7 mil seguidores, perfil confirmado por esta
sessão), o repositório público de samples dela (`github.com/algorave-dave/samples`) e entrevistas públicas.
Os vídeos em si **não foram vistos nem ouvidos**: o TikTok serve a lista e os vídeos a partir de vários CDNs com
nomes variáveis, que o ambiente não permite autorizar em bloco. A análise baseia-se no código visível nos ecrãs.

O que se sabe por entrevistas: começou no Sonic Pi, passou para o Strudel e combina-o com o Logic
(DAW) para arranjar e gravar; faz streams em direto a programar; o álbum de estreia chama-se *Hardcore Software*.

### O que o código no ecrã revela (cada função confirmada no código-fonte do Strudel)

```js
_VOCALS: s("cycles").chop(64).loopAt(8).fit().gain(1.75).note("c2")
  // .striate("[4|8|2]").cut(1).gain(1).sometimes(ply(2|4))//.chop(4)
  .postgain(pick(postgainnn, b34t))
  .hpf(mouseX.segment(4).range(200,500))
  .lpf(slider(0.4,0.4,1).mul(100).pow(2)).lpq(5)
  ._scope({height:60, width:800})

BASS: note(bassnotes.add("{-12 0}%8")).<?>(ssaw).struct("x(8,8)")
  .detune(.5).unison(4).decay(0.25).release(1).sustain(0.3).gain(1.5)
  .postgain(pick(postgainnn, b34t)).lpenv(energy)
  ._punchcard({height:60, width:800})

_REPEAT: s("forget:2").chop(4).loopAt(1).fit().gain(0.35).note(35.2)
  .postgain(pick(postgainnn, b34t)).hpf(mouseX.segment(4).range(200,500))
  .room(0.5).lpf(slider(...)).lpq(5)

SUB: note(bassnotes.add("0").sub("0")).struct("{0,1}%8")...
```

Código visível nas miniaturas do perfil:

```js
// bateria em camadas de 808 com 'clip' curto e velocidades diferentes
s("~ cp").bank("[dmx, RolandTR808]").fast(2).gain(0.25).speed("[1, 0.8]").clip(0.1)
s("hh*32").postgain(0.5).bank("RolandTR808").speed(0.9).gain(0.75).o(2).clip(0.2)  //.jux(rev)
  ... .struct(pick(Structures, beat))           // a estrutura rítmica escolhida por uma variável global
hhc:    s("{hh!15 ~}%16").postgain(0.5).bank("RolandTR808")
breaks: s("breaks165").gain(0.5).loopAt(1).chop(16)
perc:   s("psr:[12|24|25]").fast(16).struct("x? ~ x!3 ~ …")    // sample aleatório entre 3
CHOP:   s("whatUneed:2").note(36.1).scrub("<0.83 0.19 0.33 0.1>").ply("<8 4 4 8>")
          .clip(1).postgain(2).lpf(slider(10000,400,10000)).delay(0.1).o(2).room(1).rfade(30)._punchcard()
BASSLINE: note("a2@2 e2 g#2").slow(4).decay(0.25).struct("x - - x - - x - - - x - - - - -")
          .trans("[0, -12, 7]").sound("[gm_pad_halo, square, supersaw, sine]").fast(2).lpf(slider(…))
const lpf = slider(616, 400, 4000)
hi_elsewhere: note("f3 c4 a3 e4 d3 a3 e3 b3").decay(0.1).sound("square").lpf(lpf)._punchcard()
```

Novas técnicas (todas confirmadas no código atual do strudel.cc: `scrub`, `trans`, `rfade`, `seg`, `pick`, `clip`):
- **Baixo empilhado**: uma só linha toca 4 timbres (`[gm_pad_halo, square, supersaw, sine]`) em 3 transposições
  (`trans("[0,-12,7]")`: uníssono, oitava abaixo e quinta) = baixo enorme com 12 vozes, todas no mesmo ritmo.
- **Vozes "esfregadas"**: `scrub()` salta para posições do sample e `ply()` repete-as (stutter de vocal).
- **Bancos em camadas**: `bank("[dmx, RolandTR808]")` toca duas caixas de ritmos ao mesmo tempo; `speed("[1, 0.8]")` desafina uma.
- **Hats ultra-rápidos e curtos**: `hh*32` com `clip(0.2)`, e `{hh!15 ~}%16` (15 hats e um buraco).
- **Um slider controla várias camadas**: `const lpf = slider(...)` reutilizado = um "macro" de filtro.
- Orbits curtas `.o(2)` para separar efeitos (reverb/delay) por grupo.
- Os samples vocais dela (`forget`, `giveittome`, `technologic`…) incluem excertos de músicas de outros artistas:
  **não os usamos** nas nossas faixas.

| Técnica | Como funciona | Porque soa bem | Onde a usámos |
|---|---|---|---|
| Camadas com nome (`BASS:`, `SUB:`) | Cada linha é um padrão independente a tocar em paralelo | Liga/desliga camadas ao vivo sem reescrever | Todas as músicas |
| `_` à frente do nome | Muta a camada (`_VOCALS:`) | Prepara a próxima entrada e solta-a no momento certo, como num DJ set | Documentado no CLAUDE.md |
| `S` maiúsculo à frente | **Solo** (descoberto nos nossos testes: `SNARE:` silencia o resto) | Útil para ouvir só uma camada. Cuidado com nomes como `SUB:` | Rótulos em minúsculas |
| Vozes gravadas picadas | `s("cycles").chop(64).loopAt(8).fit()` | Uma frase vocal vira um instrumento rítmico que acompanha o BPM | Amen picado em `eterno-agora` |
| `pick(postgainnn, b34t)` | Uma variável de "energia" escolhe o volume de todas as camadas de uma vez | Uma única alavanca controla a intensidade do arranjo, como um fader mestre de secção | Máscaras `on()` e `curve()` |
| `lpenv(energy)` | Envolvente do filtro ligado à mesma variável de energia | O baixo "abre" quando a energia sobe | `lpenv` no Reese e no riff |
| `mouseX` / `slider()` | Controlos em tempo real no editor | Performance ao vivo: filtros mexidos à mão | Substituído por automação escrita (`curve`), porque no iPhone não há rato |
| `.unison(4).detune(.5)` em supersaw | Várias serras desafinadas | Baixo largo e gordo (família Reese) | `reese` em `ferro-fundido` |
| `struct("x(8,8)")`, `"{0,1}%8"` | Ritmos euclidianos e polimétricos | Grooves com movimento sem escrever passo a passo | Padrões de baixo |
| `.sometimes(ply(2|4))`, `almostNever` | Variação aleatória controlada | Evita a repetição mecânica de loops | `sometimesBy(.1, ply(2))` nos hats |
| `._punchcard()` / `._scope()` | Visualização por camada | Vê-se o ritmo e o nível de cada camada | Em `kick`, `amen`, `reese`, `bass` |

**Lição principal:** ela não escreve uma música nota a nota; monta **camadas curtas em loop** (vocais picados,
baixo, sub, percussão) e conduz a **energia** com uma ou duas variáveis globais (volume, filtro) que mexem
em todas ao mesmo tempo. As secções nascem de mutar/desmutar camadas e de abrir/fechar filtros.

## 2. The Prodigy, "We Live Forever" (*No Tourists*, 2018): construção

Fontes: críticas do álbum (Red Bull, NME, Louder Sound). Não foi possível confirmar o BPM e o tom em fontes
fiáveis: os detetores automáticos discordam entre si. Por isso o BPM (150) e o tom (Fá menor) de "Eterno Agora"
são escolhas nossas, não medições da faixa original.

Características descritas pelas críticas e típicas da produção do Liam Howlett:
- Um synth "desvairado, de fazer girar a cabeça" que **desce em cascata**.
- Batidas que **chocalham** ("clattering beats"): breakbeats picados por cima de um bombo pesado.
- **Intensidade em cascata e urgência**, a lembrar a fase clássica do grupo: tensão permanente, poucos momentos de alívio.
- Produção agressiva: distorção em quase tudo, baixo áspero, alarmes/sirenes, risers e impactos nas transições.

### Como isso foi aplicado em "Eterno Agora" (original)

| Elemento | Implementação Strudel |
|---|---|
| Riff em cascata | Arpejos descendentes a semicolcheias sobre i–VII–VI–V (Fm–E♭–D♭–C), supersaw de 6 vozes |
| "Desvairado" | Deriva de afinação `perlin.range(-.25,.25)` + vibrato rápido `vib("7:.15")` + distorção leve |
| Breaks a chocalhar | Amen (`breaks152`) em 48 fatias, reordenado a cada compasso, + kick 909 distorcido |
| Urgência | Alarme em quadrada nos builds, rolos de tarola que dobram de velocidade, riff com `ply(2)` no fim do Build 2 |
| Drops que crescem | Drop 2 = Drop 1 + oitava acima do riff a partir do compasso 80 |
| Respiração | Break de 16 compassos: pads, riff a meio-tempo em FM com delay longo, Amen com HPF a 800 Hz |

Nada da melodia, letra, voz ou samples do original foi usado. O sample `rave/prodigyloop` dos dirt-samples foi
deliberadamente evitado.

## 3. Projetos e servidores MCP avaliados

| Projeto | Estado (testado em 18/12/2026) | Uso no sistema |
|---|---|---|
| music-studio.linxule.com/mcp | Responde: `Music Studio 0.14.1`, 10 ferramentas | Conector remoto grátis para o Claude mobile (player Strudel no chat, links de partilha 30 dias) |
| play.djopus.party/mcp | Responde: `djopus 1.0.0`, 23 ferramentas (write, play, compose, validate…) | Conector remoto grátis; toca numa aba do browser do utilizador |
| williamzujkowski/live-coding-music-mcp | Código revisto (28 ferramentas, AGPL); servidor stdio com Playwright | Configurado em `.mcp.json` para sessões Claude Code; não funciona no telemóvel |
| linxule/mcp-music-studio | Código revisto (é o servidor por trás de music-studio.linxule.com) | Via URL remoto |
| strudelhub.com | Site acessível (HTTP 200) | Inspiração/consulta |
| soundspurple.com | **Indisponível**: o servidor não respondeu (erro 502 do proxy: sem ligação ao host) | Não integrado |
