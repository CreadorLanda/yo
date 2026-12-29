# Mundos: jogos 3D com amigos

`@zwosocial/world` (`sdk/world`) é como quem nunca fez um jogo 3D faz um que
parece e se joga como um a sério: um lugar com chão, água, céu e luz, pessoas que
correm, saltam e dançam nele, amigos que também lá estão, e coisas que se mexem, atiram, abrem
e dão pontos. Assenta em `@zwosocial/games` (quem joga, salas, tabelas) e em three.js,
e um mundo é um jogo web como outro qualquer para a app, a galeria e a revisão
([creators.md](creators.md)).

Três regras:

1. **Redondo.** Nada é feito de blocos. Todas as arestas são suaves, todos os corpos se mexem como corpos,
   e a luz, o ar e o vento fazem o resto.
2. **Funciona sem nada escrito.** Um ficheiro de mundo sozinho já é um jogo: andar, saltar,
   moedas, lugares a que se volta, plataformas que se mexem, amigos. O código é para o que o teu tem de especial.
3. **Os amigos vêm de graça.** O que alguém faz é visto por todos, sem uma palavra sobre
   redes no código do jogo.

---

## 1. Medidas

Metros, `y` para cima, segundos, e graus em tudo o que uma pessoa escreve. Uma pessoa tem 1,6 m
de altura. Anda a 2,6 m/s, corre a 6,2, salta 1,6 m para cima e 4,5 m para a frente quando corre, passa
sozinha por cima de 0,35 m e aguenta-se em encostas até 48°. São as mesmas em todos os
mundos, para que um salto que parece possível o seja; um jogo pode mudá-las para si.

---

## 2. O ficheiro do mundo

`alguma-coisa.world.json`. Escreve-o o editor do Studio, uma pessoa consegue lê-lo, e um
agente consegue mudá-lo. `readWorld(json)` (`sdk/world/src/format.ts`) transforma seja o que for num mundo
que se pode abrir sem perigo e numa lista do que estava mal, com a linha e como se corrige. O
Studio, as suas ferramentas para agentes e o jogo usam a mesma função. O `zwo check` também lê com ela cada mundo do projeto.

```json
{
  "format": "zwo.world", "version": 1,
  "name": "Ilha",
  "land": { "side": 160, "cells": 128, "heights": "<base64>", "paint": "<base64>", "water": 0, "beyond": "sea" },
  "sky": { "look": "theme", "clouds": 0.4, "haze": 0.3, "wind": 0.35 },
  "starts": [{ "at": [0, 0, 12], "turn": 180 }],
  "things": [
    { "id": "k3f", "piece": "tree.baobab", "at": [14, 0, -6], "turn": 40, "size": 1.2 },
    { "id": "p01", "piece": "pad.round", "at": [4, 2, 0], "color": "main", "does": { "move": { "by": [0, 4, 0], "in": 3 } } },
    { "id": "m01", "piece": "coin", "at": [4, 7.4, 0], "tags": ["moeda"], "does": { "take": { "gives": { "moedas": 1 }, "back": 8 } } }
  ]
}
```

- `land`: um quadrado de chão de 16 a 400 m, com `cells` de 16 a 256 de cada lado.
  `heights` são (cells + 1)² números de 16 bits com sinal, o byte mais baixo primeiro, em centímetros,
  linha a linha de norte (−z) para sul e de oeste (−x) para leste. `paint` são outros tantos bytes:
  o tipo de chão em cada ponto (2.1). `water` é a altura do mar, ou `null`. `beyond` é
  o que há à volta do quadrado: `sea`, `sand`, `hills` ou `nothing` (um mundo a flutuar).
  Sem `land` só há o que está em `things`.
- `sky.look`: `theme` (a luz do tema da pessoa: uma tarde quente nos claros, uma noite
  com lua nos escuros), `morning`, `noon`, `sunset`, `night`, `storm`, `dream`.
- `starts`: onde as pessoas aparecem, até 16. Sem nenhum, no chão, ao meio.
- `things`: até 4000. `id` tem até 12 de `a-z0-9`, um para cada. `piece` é uma do kit (3) ou
  do jogo (`my.<nome>`). `turn` é à volta de `y`; `tilt: [x, z]` é para o resto. `size` é um número ou
  `[x, y, z]`, de 0,1 a 20. `color`: 2.2. `name` é um nome para o código a encontrar, e `tags` são até 8.
  `with` são as opções da peça. `does`: secção 4. `still: false` faz dela um corpo que cai e
  rola: sem isso uma bola ou um caixote do ficheiro fica onde foi posto, e um que o código lá põe cai sozinho.
  `ghost: true`: vê-se e não se toca. `guide: true`: só o editor a mostra (onde acaba a parte de antes, até onde chega
  um salto), e no jogo não está. `group` (as coisas com o mesmo escolhem-se juntas) e `locked` (um clique passa
  através dela) também são só para o editor, e não mudam nada no jogo.

`readWorld(json, pieces)` nunca atira um erro. Cada achado tem uma `rule`, um `level` (`error`, `warning`), o `path` no ficheiro, a
`line`, o que está mal e como se corrige, em português e em inglês. Com `pieces` (as do kit, e as do
jogo) conhece também nomes e opções. `writeWorld(world)` escreve os mesmos bytes para o mesmo mundo, uma linha por coisa. Ambas
estão em `@zwosocial/world/format`, que pesa 9 KB e não desenha nada, e a lista das peças está em `@zwosocial/world/pieces.json`.

### 2.1 Tipos de chão

`0 relva`, `1 relva seca`, `2 areia`, `3 terra vermelha`, `4 terra`, `5 pedra`, `6 caminho`, `7 neve`, `8 lama`, `9 musgo`,
`10 flores`, `11 calçada`. Misturam-se uns nos outros. Cada um tem o seu som de passos, o seu pó e o que nele cresce.

### 2.2 Cores

`main` e `pop` (do tema da pessoa), uma do kit (`clay`, `sand`, `sun`, `coral`, `rose`, `plum`, `night`, `sea`,
`sky`, `mint`, `leaf`, `olive`, `wood`, `stone`, `bone`, `snow`, `ink`), ou `#RRGGBB`. As do kit foram
escolhidas para ficarem bem juntas e com qualquer luz.

---

## 3. Peças

Uma peça é uma forma com as suas cores, o que dela se pode tocar, e umas opções. São
feitas de números quando o jogo abre, por isso o kit inteiro não pesa nada para descarregar, e cada uma
existe uma vez na placa gráfica, sejam quantas forem. Um jogo traz as suas com
`world.model('casa.glb')`: a partir daí é `my.casa`, e o que no ficheiro do mundo o for aparece.

A interface está em `sdk/world/src/piece.ts`. Grupos: `nature`, `land` (rochas, ilhas, pontes),
`houses`, `street`, `play` (aquilo de que se fazem os jogos: plataformas, barras, molas, portas de passagem), `things` (o que
se leva, se apanha ou se chuta), `light`, `water`, `rides`. O kit tem 118 (`sdk/world/src/pieces/`).

Uma peça escreve-se com `clay.ts`, que só conhece formas redondas (`ball`, `lathe`, `tube`, `slab`, `sheet`, `rock`…) e
pinta cada uma com uma cor, com quanto da cor da coisa vai por cima dela, quanto o vento a mexe, quanto
brilha e a luz que dá. O que a luz precisa calcula-se ali: os vãos são mais escuros, e as arestas estão gastas.

- Desenha-se com `make(chosen, 1)` quando está perto e com `make(chosen, 0)` quando não está. Mais duas formas, para mais
  longe, saem sozinhas da segunda (`seen/fewer.ts`).
- A origem dela é onde assenta no chão, menos no que roda ou pende dali: `hammer`, `swing`, `roller`, `log.roll`, `wheel.big`,
  `ring`, `bunting`, `string.lights`, `lantern.paper`. Uma ilha tem-na no meio da relva.
- `size` é o tamanho com que vem, `solid` o que se pode tocar, `lamps` as luzes que dá, e `spots` onde
  acontecem coisas nela: `seat`, `left` e `right` para sentar, `driver`, `seat1`… e `hold` para conduzir, `door`, `out`, `top`, `climb`,
  `shop`, `smoke`, `foam`.
- Uma `Part` com `turns` roda sozinha: a luz do farol, as pás de uma ventoinha.
- `surface: 'falls'` é água que cai por um penhasco (`falling`), a bruma dela (`mist`) e as sete cores no ar (`bow`). Acaba onde está a
  água do mundo, também quando essa sobe. As peças `falls` e `rainbow` são feitas com ela.

Um jogo faz peças suas com o mesmo barro, e dá-as quando abre: `clay.piece('things', 'my.sino', …)` e
`open(file, { pieces: [SINO] })`. `games/kalandula/src/bell.ts` é uma.

Para as ver, a partir de `sdk/world` (as imagens vão para `LOOK_OUT`, ou para uma pasta do sistema):

```bash
bun run look sheet play               # um grupo, ou ids com vírgulas; --dark, --look sunset, --main FF7A59
bun run look one car.candongueiro     # uma delas, dos quatro lados
bun run look looks hair               # todos os cabelos, tops, partes de baixo, sapatos, adereços, caras ou peles
bun run look strip run                # um movimento, imagem a imagem
bun run look fx                       # todos os efeitos, do primeiro momento ao último
bun run look place largo --look night --people 8 --cost 1   # um mundo inteiro, e quanto custa cada parte dele
```

---

## 4. O que as coisas fazem

Sem código, no ficheiro ou com `thing.does({ … })`. O que se mexe sozinho calcula-se a partir
do relógio da sala, por isso está no mesmo sítio em todos os telemóveis e não é preciso dizer nada a ninguém.

Uma peça já traz os seus (uma escada trepa-se, um trampolim atira), e o que aqui se escreve vai por cima, nome a nome:
`true` são as medidas habituais, e `false` tira um.

| | |
|---|---|
| `move` | `{ by: [x, y, z], in: 3, wait: 0.5, ease: "soft"\|"even"\|"snap", way: "back"\|"loop"\|"once", late: 0 }`: vai e volta; quem está em cima vai com ela |
| `spin` | `{ in: 4, around: "y"\|"x"\|"z", late: 0 }`: uma volta a cada 4 s; `in` abaixo de zero roda ao contrário |
| `swing` | `{ angle: 60, in: 3, around: "z", late: 0 }`: como um sino |
| `blink` | `{ on: 2, off: 1.5, late: 0 }`: está lá, e depois não está |
| `crumble` | `{ after: 0.7, back: 4 }`: treme quando alguém a pisa, e cai |
| `bounce` | `{ high: 6 }`: atira quem a pisa a essa altura |
| `push` | `{ by: [0, 0, 4] }`, nas direções da própria coisa: um tapete quando é sólida, vento quando se passa através dela, e então vão com ele riscos e folhas. Para cima é sempre vento, por cima da coisa |
| `slip` | `{ much: 0.8 }`: gelo, lama |
| `take` | `{ gives: { moedas: 1 }, back: 8 }`: desaparece para todos, e volta ao fim de 8 s (sem `back`, nunca) |
| `check` | `{ n: 3 }`: quem cai volta aqui. Um com `n` mais baixo não toma o lugar de um mais alto |
| `hurt` | `{ how: "back"\|"out", push: 3 }`: de volta ao último `check`, ou fora da ronda |
| `finish` | `{}`: quem aqui chega, chegou |
| `send` | `{ to: "nome de outra coisa" }`: uma passagem para lá |
| `opens` | `{ by: [0, 3, 0], when: "near"\|"button"\|{ moedas: 10 }, button: "nome", stays: 3 }`: uma porta |
| `button` | `{ for: "nome" }`: uma coisa para pisar ou carregar |
| `says` | `{ text: { pt, en }, near: 3 }` |
| `climbs` | `{}`: uma escada, uma corda, uma rede: para cima e para baixo com o manípulo, e sai-se com um salto |
| `swims` | `{}`: água lá dentro, tão funda como ela é alta |
| `sits` | `{}`: um sítio para sentar |
| `rides` | `{ speed: 14, seats: 4, kind: "car"\|"boat"\|"kite" }` |
| `sound` | `{ file: "mar.mp3", near: 12 }` |

### 4.1 As regras do jogo

`rules` no ficheiro do mundo diz como se joga, sem código, em frases como as de `does`: `true` são as medidas de costume.

| | |
|---|---|
| `wins` | `{ who: "first" }`: quem chegar primeiro a um `finish` |
| | `{ who: "most", of: "moedas" }`: quem tiver mais do que as coisas dão; `"fewest"`, quem tiver menos |
| | `{ who: "last" }`: o último de pé. Quem cai está fora, a não ser que `lives` diga outra coisa |
| | `{ who: "longest" }`: quem ficar mais tempo sem cair |
| | `{ who: "nobody" }`: há rondas, e ninguém ganha |
| `round` | `{ lasts: 120, count: 3, least: 1, rest: 7 }`: dois minutos, depois de três, dois, um; basta uma pessoa para começar, e a seguinte vem 7 s depois do fim. `lasts: 0` dura até se decidir, que é o costume com `last` e `nobody` |
| `lives` | `{ n: 3 }`: quem cai ou se magoa perde uma, e sem nenhuma fica fora até à próxima ronda. São o valor `vidas`, por isso um `heart` dá mais uma |
| `back` | `{ to: "check" }`: quem cai volta ao último `check` a que chegou; `"start"`, sempre onde começou |
| `water` | `{ is: "fall" }`: quem entra na água caiu, como se fosse do mundo abaixo. `"swim"`: nada. Onde o chão tem água, o costume é `fall` com `last` e `lives`, e `swim` com os outros |
| `teams` | `{ colors: ["coral", "sea"] }`: duas equipas, o mais iguais que puder ser, cada uma vestida da sua cor. O que as pessoas delas têm conta junto, também o que alguém deu antes de sair; com `longest` é a média de cada um. `main` e `pop` não servem, porque cada telemóvel tem as suas |
| `podium` | `{}`: no fim os três primeiros sobem a ele. Está lá sempre que alguém ganha, e `false` tira-o |

Uma frase chega. Com `"rules": { "wins": { "who": "first" } }` e um `finish` no mundo há uma corrida: todos vão para as partidas, há
uma contagem e ninguém corre antes de ela acabar, vê-se o relógio, em cada ronda as moedas estão lá outra vez, as portas estão
fechadas e os carros, as bolas e os caixotes nos seus lugares, diz-se quem ganhou, há um pódio, e começa outra. Dois que tenham o mesmo ficam no mesmo lugar.

Quem chega a meio joga logo, menos em `last`, `longest` e com `lives`, onde teria vantagem: aí vê até à próxima ronda, e lê que entra
nela. Quem começou sozinho um jogo desses, com rondas sem fim, começa-o outra vez quando chega um amigo. Quem sai a meio de `last` está
fora. Quando estão todos fora, ou todos chegaram, a ronda acaba antes do tempo.

Em código é a mesma coisa. `world.rounds()` é a ronda que o ficheiro fez, e `world.rounds({ wins: …, round: … })` faz a mesma num
script, com as mesmas palavras. Ouve-se, e faz-se mais por cima:

```ts
const round = world.rounds();
round.on('start', () => world.message({ pt: 'A maré sobe', en: 'The tide rises' }));
round.on('end', (places) => places[0]?.play('dance'));
```

Em todas as rondas ninguém anda antes de a contagem acabar. `on('count')` ouve-se quando ela começa, num só telemóvel, como `start` e `end`.

`{ least, count, lasts, rest, by, order }` sozinhos são uma ronda que só conta: espera que o script junte as pessoas com `gather`, diga
quem chegou com `arrive`, e chame `world.podium`. Com `keeps: true`, quem saiu com `out()` continua de fora nas rondas seguintes,
até o script o trazer com `back()`.

---

## 5. Em código

```ts
import { open } from '@zwosocial/world';
import ilha from './ilha.world.json';

const world = await open(ilha, { together: true });

world.on('take', 'moeda', (who) => who.say('+1'));
world.on('touch', 'vulcao', (who) => who.push([0, 12, 0]));
world.on('press', 'sino', (who, bell) => { bell.shake(); world.sound('sino.mp3', { at: bell }); });

const race = world.rounds({ least: 1, count: 3, lasts: 120 });
race.on('start', () => race.gather());
world.on('finish', (who) => race.arrive(who));
race.on('end', (places) => world.podium(places));
```

`race.arrive(who, 15)` soma 15 segundos ao tempo dessa pessoa, e os lugares seguem-no.

**Onde corre o código.** Todos os telemóveis correm o mesmo script. O que uma pessoa faz (`touch`, `take`,
`press`, `finish`, `enter`, `exit`…) ouve-se uma vez, no telemóvel dela, e o que o
código lá muda (`who.add`, `thing.hide`, `world.set`) vê toda a gente. O que ninguém faz,
como o tempo, ouve-se num só telemóvel: `world.each(5, () => world.spawn({ … }))`. Por isso não há nada para
enviar, e nada acontece duas vezes.

- `world.add(thing)`: parte do mundo; todos os telemóveis correm esta linha, depois de `open` ou de um `model`, sempre pela mesma ordem.
  `world.spawn(thing)`: diz-o um telemóvel (em `each`, no que alguém faz), e está lá para todos.
- `world.set(name, value)` logo a seguir a `open` é com que um valor começa: quem vem depois encontra o que lá está.
- `on('value', nome, …)` ouve-se quando um valor muda. O que já lá estava antes de um telemóvel chegar não é novidade nele: um script
  lê-o com `get`, logo a seguir a `open`.
- `world.set` é a última palavra de quem a disser por último. `world.add(name, 1)` conta: de dois que somam no mesmo instante nenhum se perde.
- Duas pessoas que tocam na mesma moeda no mesmo instante: decide a sala, e só uma a tem.
- Quem empurra uma bola ou um caixote mexe-o logo no seu telemóvel, e é dele até outra pessoa o fazer.

Está tudo nos tipos (`sdk/world/src/api.ts`), com uma linha sobre cada um:

- **O que acontece**: `on` com `join`, `leave`, `touch`, `enter`, `exit`, `take`, `press`, `finish`, `check`, `land`, `out`, `back`, `say`, e
  `value` (uma coisa que `world.set` mudou) e `frame`. Sobre que coisas é diz-se com um nome, uma etiqueta ou uma peça.
- **Coisas**: `find`, `all`, e de cada uma `put`, `go`, `hide`, `show`, `color`, `does`, `push`, `shake`, `open`, `set`, `get`, `drop`.
- **Tempo**: `each`, `after`, `wait`, `time`, `rounds`, `podium`. Uma ronda passa por `waiting`, `counting`, `playing` e `over`; conduz-a
  um telemóvel, e se esse se for embora outro continua dali.
- **Palavras**: `title`, `message`, `count`, `clock`, `points`, `places`, `arrow`. Para todos, ou para um com `to`.
- **Mais**: `bot`, `button`, `phrases`, `sound`, `music`, `puff`, `sky`, `model`, `height`, `ground`, `camera`, e o próprio three.js em `scene`,
  `camera3` e `renderer`.

### 5.1 Mundos que se juntam

`world.lay(file, { slot, at, turn, flip })` põe um ficheiro de mundo inteiro dentro deste: ali, rodado, ou em espelho. Todos os telemóveis
correm a linha, e o mesmo `slot` tira o que lá estava. É assim que um percurso nunca é igual: mundos pequenos feitos à mão no
editor, e um número na sala que diz quais (`games/kalandula/src/way.ts`). O que está num ficheiro só como medida para a
mão, `"guide": true`, não vem com ele. Responde com `things`, `find` e `drop`.

`world.water(high, seconds)` faz subir ou descer a água do mundo todo, num telemóvel e para todos, também para quem chega
depois. `world.water()` é a altura a que está agora.

`world.record()` aponta por onde vais. O `stop()` dele dá um texto curto para guardar, e `world.ghost(text)` corre ao teu lado como
tu foste. Mais ninguém o vê.

`world.audio` é onde um jogo põe os sons que ele próprio faz: `null` até ao primeiro toque, e o kit cala-o numa pausa.

### 5.2 Pessoas

`world.me`, `world.people`: `name`, `at`, `turn`, `state` (`stand`, `walk`, `run`, `jump`, `fall`, `swim`, `climb`, `hang`, `sit`,
`ride`, `out`), `get(name)`, `set(name, value)`, `add(name, much)`, `put(at, turn)`, `push(by)`, `say(words)`,
`play(move)`, `carry(to, seconds, high)`, `hold(thing)`, `drop()`, `out()`, `back()`, `fast`, `high`, `size`.

Gestos: `wave`, `cheer`, `dance`, `clap`, `point`, `laugh`, `cry`, `bow`, `sleep`, `throw`, `kick`, `push`.

O aspeto de uma pessoa é um texto curto, `look` (`sdk/world/src/look.ts`): pele, cabelo e a cor dele, cara, parte de cima, parte de baixo,
sapatos, alguma coisa na cabeça, duas cores e um número para as costas de uma camisola. `1.s2h3k1f0t2b1o0w0n10.5B3DF5.FFB90F` é a
versão 1, uma letra para cada parte (`s` pele, `h` cabelo, `k` a cor dele, `f` cara, `t` cima, `b` baixo, `o` sapatos, `w` o que se
usa, `n` o número, que pode faltar) e as cores. `e` (óculos), `m` (barba),
`j` (brincos), `c` (corpo) e `g` (o que a pessoa disse que é: 1 homem, 2 mulher, 3 prefere não dizer) vieram
depois e só lá estão quando não são 0: um texto sem elas quer dizer nenhum, e sem `g`, que ainda ninguém respondeu. O que não se
consegue ler fica como o que uma pessoa tem quando não se diz nada, e nunca é um erro, e uma app que volte a escrever o look
escreve isso tal como veio. Sem ele, sai do id da pessoa, para que ninguém seja igual a outro.

Faz-se uma vez, no Zwo (`games/espelho`, que se abre do perfil e de "O que tenho"), e é-se esse em todos os jogos
3D. O `g` é a primeira coisa que lá se pergunta, uma só vez, e pode mudar-se depois em "Corpo". Escolhe o boneco com que
começa quem é novo, o que o dado sorteia e o corpo no Trumuno, e nada do que há para vestir. A app tira-o do look que
dá a um jogo de um criador, e só os nossos jogos o têm. A app dá-o a um jogo que tenha `profile.basic` e o peça, ou um que é só desse jogo quando a pessoa não mostra o seu,
e aos telemóveis dos outros, selado ([creators.md](creators.md),
5.3). Quem se refaz com um mundo aberto é logo o novo, para todos os que lá estão, a não ser que o jogo o tenha vestido
de outra maneira (`who.look = …`): isso fica. `who.portrait()` é uma imagem pequena da cara, como endereço para um
`<img>`, feita pelo telemóvel que a mostra. A lista de `world.places` e as setas para pessoas têm-na sozinhas.

As pessoas não se escrevem dentro de um jogo. Têm gestos e algumas frases, e a conversa é de onde vieram.

### 5.3 A câmara e as mãos

`world.camera`: `follow` (como vem), `side`, `above`, `first`, `still`, `path`, e nunca atravessa uma parede nem vai para debaixo de água.
`look(to)` vira-a para um sítio enquanto segue, e `wet(much)` põe gotas no vidro.
Aparece um manípulo onde cair o polegar esquerdo, o direito roda a câmara, e há um botão para saltar e até mais três
(`world.button({ … })`). O que se pode fazer com o que está perto (sentar, carregar, conduzir, falar) é um botão que vai e vem.
Os gestos e as frases estão num leque ao cimo. Com um teclado: WASD ou setas, shift para andar, espaço, `E` para o que está perto, `Q` para o
leque, `1` a `8` para os gestos, e o rato. Com um comando também.

Com `open(file, { hands: true })` as pessoas agarram-se a uma beira a que quase chegaram, até 1,3 m acima do salto. Sozinhas içam-se
num instante, e quando um amigo junto à beira carrega em **Dar a mão** estão logo em cima: `world.on('help', (who, friend) => …)`.
Quem empurra para longe da beira larga-a, e ninguém se pendura do que passa a voar, nem debaixo de água.

Com `open(file, { tumbles: true })` uma pancada forte, como a de um martelo, tira os pés do chão às pessoas: rebolam até parar, e levantam-se.
`who.dive()` atira-as para a frente, deitadas, um pouco mais longe do que um salto, e `who.tumble(segundos)` tira-lhes os pés do chão. Até se
levantarem não fazem nada do que o polegar pede. Quem mergulha contra alguém também o deita abaixo: `world.on('bump', (who, other) => …)`.

`open(file, { cast })` desenha as pessoas como o jogo quiser, e elas continuam a mexer-se como toda a gente. Um `Cast` diz o comprimento dos
ossos, dá quatro formas para uma personagem, de perto a longe, e um pedaço de GLSL, `paint`, que lhes dá a cor. A luz, as sombras, os passos e
as expressões são os do kit. `games/tombo/src/dolls.ts` é um deles.

Um bot feito com `world.bot({ …, plays: true })` entra nas rondas como as pessoas: chega, ganha, e recomeça com os outros.
Com um `id` próprio pode sair e voltar, e é o mesmo em todos os telemóveis. `bot.steer((segundos) => ({ x, z, jump }))` entrega o manípulo dele ao código, em cada passo, no telemóvel que o move.

Quem está fora de uma ronda, ou só vê, voa atrás de um dos outros, e um toque passa ao seguinte. Quem pediu ao telemóvel
menos movimento tem uma câmara que não treme, não se inclina nem corre à frente.

---

## 6. Como se desenha

- Uma luz para tudo (o sol ou a lua), com sombras suaves perto da pessoa e pintadas ao longe; ar da cor
  do céu; um contorno claro em quem está contra a luz; vento nas folhas, na relva, nos panos e na água.
- Tudo o que está parado desenha-se em duas chamadas (uma para o que é duro e outra para folhas e panos), e tudo o que
  se mexe também; o que é transparente tem a sua. Todas as pessoas são uma chamada. Cada coisa passa por quatro formas à medida que
  se afasta, e só as duas pessoas mais próximas têm a sua inteira.
- Os candeeiros são pintados num só campo de luz à volta da pessoa, por isso podem ser quantos forem.
- 60 imagens por segundo num telemóvel médio de há quatro anos, e 30 no mais barato que corre a app: no máximo 120
  chamadas e 150 000 triângulos por imagem. Mede-se enquanto corre, e abdica, por esta ordem: pontos do
  ecrã, relva, até onde vão as sombras, sombras.
- O kit tem no máximo 1 MB para descarregar, com a física, e tudo o resto é o que o jogo traz. Agora são 699 KB, com o three.js
  (`bun run check` em `sdk/world` diz quanto pesa cada parte). A física é o Rapier 0.34, construído por nós só com o que o kit usa
  (`sdk/world/physics`): 287 KB em vez dos 586 KB do pacote que está no npm.
- Um mundo precisa de uma web view do Chrome 97 ou mais recente, ou do iOS 16: a física é WebAssembly, e a página fechada de um jogo
  (`'wasm-unsafe-eval'`) não o consegue deixar correr numa mais antiga. Isso vê-se primeiro, e a pessoa lê o que tem de atualizar: o Android
  System WebView, ou o iOS. O código em si está escrito para o Chrome 83 e o Safari 15.1.
- Pára quando a app diz `pause`, e devolve tudo quando é fechado. Sozinho, o tempo também pára; com amigos, o mundo continua sem quem
  está fora.

---

## 7. Experimentar sem ecrã

`@zwosocial/world/testing` abre um mundo em Node ou Bun, com física e salas e sem imagens, e com um tempo só seu, para
que um minuto de jogo demore um instante e corra sempre da mesma maneira. As salas são as de `@zwosocial/games`, e a rede
entre os telemóveis é tão má quanto se quiser.

```ts
const { phones: [yara, kiala], wait, until, joins } = await play('src/main.ts', ['Yara', 'Kiala'], { network: { delay: 120, jitter: 60, loss: 3 } });
yara.go([4, 0], 'run');
await wait(3);
yara.jump();
await wait(1);
assert.equal(yara.get('moedas'), 1);
assert.equal(kiala.sees('Yara').get('moedas'), 1);
// Com { looks: { Yara: '1.s2h7k0f3t8b0o4w5n10.D9553F.F1E7D2' } } são as personagens que fizeram.
```

`play` recebe o script do jogo (cada telemóvel tem uma cópia sua, junta com o esbuild), um ficheiro de mundo, ou uma função a
que se dá `open`. Um telemóvel pode `go`, `push`, `stop`, `jump`, `press`, `button`, `say`, `play`, ficar sem rede com `falls`, e
ir-se embora com `leaves`. O que lhe foi dito está em `read` (palavras), `heard` (sons), `said`, `points`, `offers` (o botão ao lado do polegar) e
`buttons`. Podem jogar muitos ao mesmo tempo, cada um numa função que espera por si: todos esperam no mesmo tempo. `joins('Zuri')` é alguém que chega a meio, e com `{ watch: true }` alguém que só vê.

---

## 8. Fazê-lo com as mãos

`zwo new minha-ilha` começa por uma ilha que já é um jogo, e `zwo dev` abre o Studio, onde todos os `*.world.json` do
projeto se fazem com as mãos, em **Mundo**. O que se faz escreve-se logo no ficheiro, uma coisa em cada linha; o que
outro lá escreve entretanto, uma pessoa ou um agente, entra no editor como um passo que se pode desfazer. Nunca se escreve
por cima do que é deles: o servidor do Studio só aceita um ficheiro de quem leu a última versão.

Os telemóveis que estão na mesa ficam com o que mudou sem abrir outra vez. No Studio um mundo sabe de que ficheiro veio
(`Symbol.for('zwo.file')`, posto lá pela construção do `zwo dev` e por mais nenhuma), e o Studio põe `globalThis.zwoWorld` em cada
telemóvel. Com os dois, o kit ouve o que mudou nesse ficheiro e chama `Game.become(world)`: o que é igual continua como estava, o que
não é toma o seu novo lugar, e as pessoas ficam onde estão. Um pacote não tem nenhum dos dois.

O editor são duas metades. `sdk/cli/src/world` é o que se sabe e se muda, sem ecrã: `Doc` (o mundo, os seus passos e o que está
escolhido; desfazer devolve os mesmos bytes), `Space` (o que está por baixo de um sítio, o que assenta em quê), `Reach` (até onde uma pessoa chega, com
o salto do kit), `wrong.ts` (o que não funciona, e o que o corrige), o chão e as suas receitas, e o que cresce.
`sdk/cli/studio/world` é o que se vê e se toca. A página do editor só se carrega quando um projeto tem um mundo.

- **Reach** vai de onde as pessoas começam, pelo chão, por cima do que atira, leva e se mexe, e diz quanto falta para o que
  é para ser alcançado. Não sabe nada de correr por uma parede nem do que faz um script. Com `open(file, { hands: true })` num
  script conta mais 1,3 m, para as mãos.
- **A barra de um telemóvel** é o que se vê de uma vez do pior sítio, contra o máximo que a secção 6 deixa.
- **Modelos**: um `.glb` largado em cima do mundo vai para a pasta `public` do projeto e é a peça `my.<nome>`.

## 9. Para um agente

O `zwo mcp` tem as mesmas mãos: `world_look` (o chão em alturas e tipos, e cada coisa com o seu lugar), `world_see` (uma imagem
de um lado), `world_pieces`, `world_change` (pôr, mudar e tirar muitas ao mesmo tempo), `world_ground`, `world_air` e `world_check`
(o que está mal, a que é que se chega, e corrigi-lo pelo número). São `sdk/cli/src/world/agent.ts`, sobre as funções do
editor. O que não tem altura assenta sozinho no que lá estiver. Cada chamada escreve-se logo, por isso quem tem o Studio aberto vê-a
acontecer, e tem um passo para desfazer por cada uma.

## Quanto se pede a cada telemóvel

Um jogo que desenha tudo o que o telemóvel aguenta aquece-o, trava o resto e gasta a bateria (#846). Por isso, cada tipo de telemóvel tem um teto, em `sdk/world/src/strength.ts`, conforme a placa gráfica e a memória:

| | Pontos por ponto da página | Pormenor | Imagens por segundo | Luz |
|---|---|---|---|---|
| `weak` (Galaxy J6) | 1 | 0 | 30 | curta |
| `middle` (iPhone 7 Plus) | 1,25 | 1 | 60 | curta |
| `strong` (iPhone 13 Pro) | 1,5 | 2 | 60 | inteira |
| `whole` (um computador) | 2 | 3 | 60 | inteira |

`Quality` só desce a partir daí, e só volta a subir até lá. Um telemóvel que cai sozinho para metade das imagens está quente ou a poupar bateria: segue certo a 30, com menos, e só se lhe volta a pedir mais passados minutos. A luz curta é `LITE`, em `seen/glsl.ts`. `Beat` impede que um ecrã de 120 desenhe o dobro das imagens. Um mundo em pausa não pede nenhuma.

Os outros jogos usam os mesmos tetos: `games/sdk/sharp.ts`, e `OF` em `games/leba/src/grade.ts`.
