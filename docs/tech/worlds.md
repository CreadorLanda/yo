# Worlds: 3D games with friends

`@zwosocial/world` (`sdk/world`) is how somebody who never made a 3D game makes one that
looks and plays like a real one: a place with ground, water, sky and light, people who
run, jump and dance in it, friends who are there too, and things that move, bounce, open
and give points. It stands on `@zwosocial/games` (who plays, rooms, boards) and three.js,
and a world is a web game like any other for the app, the gallery and the review
([creators.md](creators.md)).

Three rules:

1. **Round.** Nothing is made of blocks. Every edge is soft, every body moves like a body,
   and light, air and wind do the rest.
2. **It works with nothing written.** A world file by itself is already a game: walk, jump,
   coins, checkpoints, moving platforms, friends. Code is for what is special about yours.
3. **Friends come for free.** What somebody does is seen by all, without a word about
   networks in the code of the game.

---

## 1. Measures

Metres, `y` up, seconds, and degrees in everything that a person writes. A person is 1.6 m
tall. They walk at 2.6 m/s, run at 6.2, jump 1.6 m up and 4.5 m far when they run, step
over 0.35 m by themselves and stand on slopes of up to 48°. These are the same in every
world, so that a jump that looks possible is possible; a game may change them for its own.

---

## 2. The world file

`something.world.json`. The editor of the Studio writes it, a person can read it, and an
agent can change it. `readWorld(json)` (`sdk/world/src/format.ts`) turns anything into a world
that is safe to open and a list of what was wrong, with the line and how to put it right. The
Studio, its tools for agents and the game use the same function. `zwo check` reads each world of the project with it too.

```json
{
  "format": "zwo.world", "version": 1,
  "name": "Ilha",
  "land": { "side": 160, "cells": 128, "heights": "<base64>", "paint": "<base64>", "water": 0, "beyond": "sea" },
  "sky": { "look": "theme", "clouds": 0.4, "haze": 0.3, "wind": 0.35 },
  "starts": [{ "at": [0, 0, 12], "turn": 180 }],
  "rules": {
    "wins": { "who": "most", "of": "moedas" },
    "round": { "lasts": 90 }
  },
  "things": [
    { "id": "k3f", "piece": "tree.baobab", "at": [14, 0, -6], "turn": 40, "size": 1.2 },
    { "id": "p01", "piece": "pad.round", "at": [4, 2, 0], "color": "main", "does": { "move": { "by": [0, 4, 0], "in": 3 } } },
    { "id": "m01", "piece": "coin", "at": [4, 7.4, 0], "tags": ["moeda"], "does": { "take": { "gives": { "moedas": 1 }, "back": 8 } } }
  ]
}
```

- `land`: a square of ground of 16 to 400 m, with `cells` from 16 to 256 on each side.
  `heights` is (cells + 1)² numbers of 16 bits with sign, little end first, in centimetres,
  row by row from north (−z) to south and from west (−x) to east. `paint` is as many bytes:
  the kind of ground at each point (2.1). `water` is how high the sea is, or `null`. `beyond` is
  what is around the square: `sea`, `sand`, `hills` or `nothing` (a floating world).
  Without `land` there is only what is in `things`.
- `sky.look`: `theme` (the light of the person's theme: a warm afternoon in light ones, a night
  with a moon in dark ones), `morning`, `noon`, `sunset`, `night`, `storm`, `dream`.
- `starts`: where people appear, up to 16. Without any, on the ground in the middle.
- `rules`: how it is played: who wins, how long a round lasts, lives, teams (4.1). Without it people are there as long as they like.
- `things`: up to 4,000. `id` is up to 12 of `a-z0-9`, one for each. `piece` is one of the kit (3) or
  of the game (`my.<name>`). `turn` is around `y`; `tilt: [x, z]` is for the rest. `size` is a number or
  `[x, y, z]`, 0.1 to 20. `color`: 2.2. `name` is one for the code to find it by, and `tags` are up to 8.
  `with` are the options of the piece. `does`: section 4. `still: false` makes it a body that falls and
  rolls: without it a ball or a crate of the file stays where it was put, and one that code puts there falls by itself.
  `ghost: true`: it is seen and not touched. `guide: true`: only the editor shows it (where the part before ends, how far a jump
  goes), and in the game it is not there. `group` (things with the same one are chosen together) and `locked` (a click goes
  through it) are only for the editor too, and change nothing in the game.

`readWorld(json, pieces)` never throws. Each finding has a `rule`, a `level` (`error`, `warning`), the `path` in the file, the
`line`, what is wrong and how to put it right, in Portuguese and in English. With `pieces` (the ones of the kit, and those of the
game) it also knows names and options. `writeWorld(world)` writes the same bytes for the same world, one line for each thing. Both
are in `@zwosocial/world/format`, which weighs 9 KB and draws nothing, and the list of pieces is in `@zwosocial/world/pieces.json`.

### 2.1 Kinds of ground

`0 grass`, `1 dry grass`, `2 sand`, `3 red earth`, `4 earth`, `5 stone`, `6 path`, `7 snow`, `8 mud`, `9 moss`,
`10 flowers`, `11 tiles`. They blend into each other. Each has its own step sound, its own dust and what grows on it.

### 2.2 Colours

`main` and `pop` (of the person's theme), one of the kit (`clay`, `sand`, `sun`, `coral`, `rose`, `plum`, `night`, `sea`,
`sky`, `mint`, `leaf`, `olive`, `wood`, `stone`, `bone`, `snow`, `ink`), or `#RRGGBB`. Those of the kit are
chosen to be good together and in every light.

---

## 3. Pieces

A piece is a shape with its colours, what of it can be touched, and a few options. They are
made of numbers when the game opens, so the whole kit weighs nothing to download, and each one
exists once for the graphics card however many there are of it. A game brings its own with
`world.model('casa.glb')`: from then on it is `my.casa`, and what is that in the world file appears.

The interface is in `sdk/world/src/piece.ts`. Groups: `nature`, `land` (rocks, islands, bridges),
`houses`, `street`, `play` (what games are made of: pads, bars, springs, gates), `things` (what is
carried, taken or kicked), `light`, `water`, `rides`. The kit has 118 of them (`sdk/world/src/pieces/`).

A piece is written with `clay.ts`, which knows only round shapes (`ball`, `lathe`, `tube`, `slab`, `sheet`, `rock`…) and
paints each one with a colour, how much of the colour of the thing goes over it, how much the wind moves it, how much it
shines and the light it gives. What the light needs is worked out there: hollows are darker, and edges are worn.

- It is drawn with `make(chosen, 1)` when it is near and `make(chosen, 0)` when it is not. Two more shapes, for further
  away, come out of the second one by themselves (`seen/fewer.ts`).
- Its origin is where it stands on the ground, except in what turns or hangs from there: `hammer`, `swing`, `roller`, `log.roll`,
  `wheel.big`, `ring`, `bunting`, `string.lights`, `lantern.paper`. An island has it in the middle of its grass.
- `size` is how large it is as it comes, `solid` what can be touched, `lamps` what lights it gives, and `spots` where
  things happen in it: `seat`, `left` and `right` to sit, `driver`, `seat1`… and `hold` to ride, `door`, `out`, `top`, `climb`,
  `shop`, `smoke`, `foam`.
- A `Part` with `turns` goes round by itself: the light of the lighthouse, the blades of a fan.
- `surface: 'falls'` is water that comes down a cliff (`falling`), its mist (`mist`) and the seven colours in the air (`bow`). It
  ends where the water of the world is, also when that rises. The pieces `falls` and `rainbow` are made with it.

A game makes pieces of its own with the same clay, and gives them when it opens: `clay.piece('things', 'my.sino', …)` and
`open(file, { pieces: [SINO] })`. `games/kalandula/src/bell.ts` is one.

To see them, from `sdk/world` (the pictures go to `LOOK_OUT`, or to a folder of the system):

```bash
bun run look sheet play               # a group, or ids with commas; --dark, --look sunset, --main FF7A59
bun run look one car.candongueiro     # one of them from its four sides
bun run look looks hair               # every hair, top, bottom, shoes, wear, face or skin
bun run look strip run                # a movement, picture by picture
bun run look fx                       # every effect, from its first moment to its last
bun run look place largo --look night --people 8 --cost 1   # a whole world, and what each part of it costs
```

---

## 4. What things do

Without code, in the file or with `thing.does({ … })`. What moves by itself is worked out from
the clock of the room, so it is at the same place on every phone and nobody has to be told.

A piece has its own to begin with (a ladder is climbed, a trampoline throws), and what is written here goes over it, name by name:
`true` is the usual measures, and `false` takes one away.

| | |
|---|---|
| `move` | `{ by: [x, y, z], in: 3, wait: 0.5, ease: "soft"\|"even"\|"snap", way: "back"\|"loop"\|"once", late: 0 }`: goes and comes back; people on it go with it |
| `spin` | `{ in: 4, around: "y"\|"x"\|"z", late: 0 }`: one turn every 4 s; `in` below zero turns the other way |
| `swing` | `{ angle: 60, in: 3, around: "z", late: 0 }`: like a bell |
| `blink` | `{ on: 2, off: 1.5, late: 0 }`: there, and then not |
| `crumble` | `{ after: 0.7, back: 4 }`: shakes when somebody steps on it, and falls |
| `bounce` | `{ high: 6 }`: throws whoever steps on it that high |
| `push` | `{ by: [0, 0, 4] }`, in the directions of the thing itself: a belt when it is solid, wind when it is a ghost, and then streaks and leaves go by with it. Upwards it is always wind, over the thing |
| `slip` | `{ much: 0.8 }`: ice, mud |
| `take` | `{ gives: { moedas: 1 }, back: 8 }`: gone for everybody, and back after 8 s (without `back`, never) |
| `check` | `{ n: 3 }`: whoever falls comes back here. One with a lower `n` does not take the place of a higher one |
| `hurt` | `{ how: "back"\|"out", push: 3 }`: back to the last `check`, or out of the round |
| `finish` | `{}`: whoever gets here has arrived |
| `send` | `{ to: "name of another thing" }`: a way through to there |
| `opens` | `{ by: [0, 3, 0], when: "near"\|"button"\|{ moedas: 10 }, button: "name", stays: 3 }`: a door |
| `button` | `{ for: "name" }`: something to step on or to press |
| `says` | `{ text: { pt, en }, near: 3 }` |
| `climbs` | `{}`: a ladder, a rope, a net: up and down with the stick, and off with a jump |
| `swims` | `{}`: water in it, as deep as it is high |
| `sits` | `{}`: a place to sit |
| `rides` | `{ speed: 14, seats: 4, kind: "car"\|"boat"\|"kite" }` |
| `sound` | `{ file: "mar.mp3", near: 12 }` |

### 4.1 The rules of the game

`rules` in the world file says how it is played, with no code, in sentences like those of `does`: `true` is the usual measures.

| | |
|---|---|
| `wins` | `{ who: "first" }`: who gets to a `finish` first |
| | `{ who: "most", of: "moedas" }`: who has more of what things give; `"fewest"`, who has less |
| | `{ who: "last" }`: the last one standing. Who falls is out, but if `lives` says otherwise |
| | `{ who: "longest" }`: who goes longest without falling |
| | `{ who: "nobody" }`: there are rounds, and nobody wins |
| `round` | `{ lasts: 120, count: 3, least: 1, rest: 7 }`: two minutes, after three, two, one; it takes one person to begin, and the next one comes 7 s after the end. `lasts: 0` goes on until it is decided, which is the usual with `last` and `nobody` |
| `lives` | `{ n: 3 }`: who falls or is hurt loses one, and with none left is out until the next round. They are the value `vidas`, so a `heart` gives one more |
| `back` | `{ to: "check" }`: who falls comes back at the last `check` they reached; `"start"`, always where they began |
| `water` | `{ is: "fall" }`: who gets into the water fell, as if out of the world: they lose a life or are out, and come back as `back` says. `"swim"`: they swim. Where the land has water, `fall` is the usual with `last` and `lives`, and `swim` with the others |
| `teams` | `{ colors: ["coral", "sea"] }`: two teams, as even as can be, each one dressed in its colour. What its people have counts together, also what somebody gave before they left; with `longest` it is what each one has on average. `main` and `pop` cannot be used, because each phone has its own |
| `podium` | `{}`: at the end the first three go up on it. It is there whenever somebody wins, and `false` takes it away |

One sentence is enough. With `"rules": { "wins": { "who": "first" } }` and a `finish` in the world there is a race: everybody goes
to the starts, there is a count and nobody runs before it ends, the clock is seen, coins are there again, doors are shut, and cars, balls and crates are back
in their places in each round, the winner is said, there is a podium, and another one begins. Two who have as much share the place.

Who comes in the middle plays at once, but in `last`, `longest` and with `lives`, where they would have an advantage: there they
watch until the next round, and read that they are in it. One who began such a game alone, with no end to its rounds, begins it
again when a friend comes. Who leaves in the middle of `last` is out. When everybody is out, or everybody has arrived, the round is over before its time.

In code it is the same thing. `world.rounds()` is the round that the file made, and `world.rounds({ wins: …, round: … })`
makes the same out of a script, with the same words. It is heard, and more is done on top:

```ts
const round = world.rounds();
round.on('start', () => world.message({ pt: 'A maré sobe', en: 'The tide rises' }));
round.on('end', (places) => places[0]?.play('dance'));
```

In every round nobody walks before the count ends. `on('count')` is heard as it begins, on one phone, like `start` and `end`.

`{ least, count, lasts, rest, by, order }` by themselves are a round that does only the counting: it waits for the script to
`gather`, to say who `arrive`d, and to call `world.podium`. With `keeps: true` whoever is
`out()` stays out in the rounds that come, until the script brings them `back()`.

---

## 5. In code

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

`race.arrive(who, 15)` puts 15 seconds on their time, and the places go by it.

**Where code runs.** Every phone runs the same script. What a person does (`touch`, `take`,
`press`, `finish`, `enter`, `exit`…) is heard once, on the phone of that person, and what the
code changes there (`who.add`, `thing.hide`, `world.set`) is seen by everybody. What nobody does,
like time, is heard on one phone: `world.each(5, () => world.spawn({ … }))`. So nothing has to be
sent, and nothing happens twice.

- `world.add(thing)`: part of the world; every phone runs this line, after `open` or after a `model`, always in the same order.
  `world.spawn(thing)`: one phone says it (in `each`, in what somebody does), and it is there for all.
- `world.set(name, value)` right after `open` is what a value begins with: whoever comes later finds the one that is there.
- `on('value', name, …)` is heard when a value changes. What was already there before a phone came is no news on it: a script reads
  it with `get`, right after `open`.
- `world.set` is the last word of whoever says it last. `world.add(name, 1)` counts: of two who add in the same moment none is lost.
- Two people who touch the same coin in the same moment: it is gone at once for both, one phone decides whose it is, and only then
  is `take` heard and what it gives given. With somebody else in the room that is a trip there and back later.
- Whoever pushes a ball or a crate moves it on their own phone at once, and it is theirs until somebody else does.

The whole of it is in the types (`sdk/world/src/api.ts`), with a line about each:

- **What happens**: `on` with `join`, `leave`, `touch`, `enter`, `exit`, `take`, `press`, `finish`, `check`, `land`, `out`, `back`, `say`, and
  `value` (something that `world.set` changed) and `frame`. Which things it is about is a name, a tag or a piece.
- **Things**: `find`, `all`, and of each one `put`, `go`, `hide`, `show`, `color`, `does`, `push`, `shake`, `open`, `set`, `get`, `drop`.
- **Time**: `each`, `after`, `wait`, `time`, `rounds` (4.1), `podium`. A round goes through `waiting`, `counting`, `playing` and `over`; one phone
  leads it, and if that one leaves another goes on from there.
- **Words**: `title`, `message`, `count`, `clock`, `places`, `arrow`. For all, or for one with `to`. `points` shows each person their own, so every
  phone says it, right after `open`.
- **More**: `bot`, `button`, `phrases`, `sound`, `music`, `puff`, `sky`, `model`, `height`, `ground`, `camera`, and three.js itself in `scene`,
  `camera3` and `renderer`.

### 5.1 Worlds that go together

`world.lay(file, { slot, at, turn, flip })` puts a whole world file inside this one: there, turned, or in a mirror. Every phone runs
the line, and the same slot takes away what was in it. It is how a course is never the same: small worlds made by hand in the
editor, and a number in the room that says which ones (`games/kalandula/src/way.ts`). What stands in a file only as a measure for
the hand, `"guide": true`, does not come along. It answers with its `things`, `find` and `drop`.

`world.water(high, seconds)` makes the water of the whole world rise or fall, on one phone and for all, also for whoever comes
later. `world.water()` is how high it is now.

`world.record()` writes down how you go. Its `stop()` gives a short text to keep, and `world.ghost(text)` runs beside you as you were.
Nobody else sees it.

`world.audio` is where a game puts the sounds that it makes itself: `null` until the first touch, and the kit hushes it in a pause.

### 5.2 People

`world.me`, `world.people`: `name`, `at`, `turn`, `state` (`stand`, `walk`, `run`, `jump`, `fall`, `swim`, `climb`, `hang`, `sit`,
`ride`, `out`), `get(name)`, `set(name, value)`, `add(name, much)`, `put(at, turn)`, `push(by)`, `say(words)`,
`play(move)`, `carry(to, seconds, high)`, `hold(thing)`, `drop()`, `out()`, `back()`, `fast`, `high`, `size`.

Moves: `wave`, `cheer`, `dance`, `clap`, `point`, `laugh`, `cry`, `bow`, `sleep`, `throw`, `kick`, `push`.

What a person looks like is a short text, `look` (`sdk/world/src/look.ts`): skin, hair and its colour, face, top, bottom,
shoes, something on the head, two colours and a number for the back of a shirt. `1.s2h3k1f0t2b1o0w0n10.5B3DF5.FFB90F` is
version 1, a letter for each part (`s` skin, `h` hair, `k` its colour, `f` face, `t` top, `b` bottom, `o` shoes, `w` what is
worn, `n` the number, which may be missing) and the colours. `e` (glasses), `m` (beard),
`j` (earrings), `c` (build) and `g` (what they said that they are: 1 a man, 2 a woman, 3 that they would rather not say) came
later and are only there when they are not 0: a text without them means none, and one without `g` that nobody answered yet. What cannot
be read becomes what a person has when nothing is said, and never an error, and an app that writes the look again writes that
back as it came. Without one it comes out of their id, so that nobody is the same as somebody else.

They make it once, in Zwo (`games/espelho`, opened from their profile and from "O que tenho"), and are that one in every 3D
game. `g` is the first thing that is asked there, once, and can be changed later in "Corpo". It chooses the character that somebody
new begins with, what the die throws and the body in Trumuno, and nothing of what there is to wear. The app takes it out of the look
that it gives to a game of a creator, and only our own games have it.
The app gives a look to a game that has `profile.basic` and asks for it, or one that is only of that game when the person
does not show theirs, and to the phones of the others, sealed ([creators.md](creators.md),
5.3). Who makes themselves anew while a world is open is the new one at once, for everybody in it, unless the game has dressed
them in something else (`who.look = …`): that stays. `who.portrait()` is a small picture of their face as an address for an
`<img>`, made by the phone that shows it. The list of `world.places` and the arrows to people have it by themselves.

People do not write to each other in a game. They have moves and a few phrases, and the chat is where they came from.

### 5.3 The camera and the hands

`world.camera`: `follow` (as it is), `side`, `above`, `first`, `still`, `path`, and never through a wall nor under water. `look(to)`
turns it towards somewhere while it follows, and `wet(much)` puts drops on the glass.
A stick appears where the left thumb falls, the right one turns the camera, and there is a button to jump and up to three
more (`world.button({ … })`). What can be done with what is near (sit, press, ride, talk) is a button of its own that comes and goes.
Moves and phrases are in a fan at the top. With a keyboard: WASD or arrows, shift to walk, space, `E` for what is near, `Q` for the
fan, `1` to `8` for the moves, and the mouse. With a controller too.

With `open(file, { hands: true })` people hold on to an edge that they nearly reached, up to 1.3 m over their jump. Alone they pull
themselves up in a moment, and when a friend near the edge presses **Give a hand** they are up at once: `world.on('help', (who, friend) => …)`.
Whoever pushes away from the edge lets go, and nobody hangs from what flies by, or under water.

With `open(file, { tumbles: true })` a hard knock, as from a hammer, takes people off their feet: they roll until they stop, and get up.
`who.dive()` throws them ahead, flat, a little further than a jump, and `who.tumble(seconds)` takes them off their feet. Until they are up
they do nothing that the thumb asks. Whoever dives into somebody throws them over too: `world.on('bump', (who, other) => …)`.

`open(file, { cast })` draws people as the game wants them, and they still move as everybody does. A `Cast` says how long the bones are,
gives four shapes for a character, from near to far, and a piece of GLSL, `paint`, that gives them their colour. The light, the shadows, the
steps and the faces are those of the kit. `games/tombo/src/dolls.ts` is one.

A bot made with `world.bot({ …, plays: true })` is in the rounds as people are: it arrives, wins, and begins again with the others.
With an `id` of its own it may leave and come back, the same one on every phone. `bot.steer((seconds) => ({ x, z, jump }))` gives its stick to the code, in every step, on the phone that moves it.

Whoever is out of a round, or only watches, flies after one of the others, and a touch goes to the next one. Who asked the phone for
less movement gets a camera that does not shake, lean or run ahead.

---

## 6. How it is drawn

- One light for everything (the sun or the moon), with soft shadows near the person and painted ones far away; air that has
  the colour of the sky; a bright edge on whoever stands against the light; wind in leaves, grass, cloth and water.
- Everything that stands still is drawn in two calls (one for what is hard and one for leaves and cloth), and so is everything that
  moves; what is seen through has its own. All the people are one call. Each thing goes through four shapes as it gets further
  away, and only the two people who are nearest have theirs whole.
- Lamps are painted into one field of light around the person, so there may be any number of them.
- 60 pictures a second on a phone of the middle range from four years ago, and 30 on the cheapest one that runs the app: at most 120
  calls and 150,000 triangles for each picture. It measures itself while it runs, and gives up, in this order: points of the
  screen, grass, how far shadows go, shadows.
- The kit is at most 1 MB to download, with physics, and everything after that is what the game brings. Now it is 699 KB, three.js included
  (`bun run check` in `sdk/world` says what each part weighs). Physics is Rapier 0.34, built by us with only what the kit uses
  (`sdk/world/physics`): 287 KB instead of the 586 KB of the package that is on npm.
- A world needs a web view of Chrome 97 or later, or iOS 16: physics is WebAssembly, and the closed page of a game (`'wasm-unsafe-eval'`)
  cannot let it run in an older one. That is looked at first, and the person reads what to update: Android System WebView, or iOS. The
  code itself is written for Chrome 83 and Safari 15.1.
- It stops when the app says `pause`, and gives everything back when it is closed. Alone, time stops too; with friends the world goes
  on without whoever is away.

---

## 7. Trying it with no screen

`@zwosocial/world/testing` opens a world in Node or Bun, with physics and rooms and without pictures, and with a time of its own, so
that a minute of playing takes a moment and always goes the same way. The rooms are those of `@zwosocial/games`, and the network
between the phones is as bad as one wants.

```ts
const { phones: [yara, kiala], wait, until, joins } = await play('src/main.ts', ['Yara', 'Kiala'], { network: { delay: 120, jitter: 60, loss: 3 } });
yara.go([4, 0], 'run');
await wait(3);
yara.jump();
await wait(1);
assert.equal(yara.get('moedas'), 1);
assert.equal(kiala.sees('Yara').get('moedas'), 1);
// With { looks: { Yara: '1.s2h7k0f3t8b0o4w5n10.D9553F.F1E7D2' } } they are the ones that they made.
```

`play` takes the script of the game (each phone has a copy of its own, put together with esbuild), a world file, or a function that
is given `open`. A phone can `go`, `push`, `stop`, `jump`, `press`, `button`, `say`, `play`, lose its network with `falls`, and
`leaves`. What it was told is in `read` (words), `heard` (sounds), `said`, `points`, `offers` (the button beside the thumb) and
`buttons`. Many can be played at once, each in a function that waits for itself: they all wait in the same time. `through('via')`
goes over the things with that tag, in the order of the file: it jumps where the ground ends, waits for what moves and goes on after
a fall, so a course is played from end to end wherever its things are. `joins('Zuri')` is somebody who comes in the middle, and with
`{ watch: true }` somebody who only watches.

---

## 8. Making it by hand

`zwo new minha-ilha` starts from an island that already is a game, and `zwo dev` opens the Studio, where every `*.world.json` of
the project is made with the hands, in **World**. What is done is written in the file at once, one thing on each line; what
somebody else writes there meanwhile, a person or an agent, comes into the editor as one step that can be undone. Nothing of
theirs is ever written over: the server of the Studio only takes a file from whoever read its last version.

The phones on the table take what changed without opening again. In the Studio a world knows which file it came from
(`Symbol.for('zwo.file')`, put there by the build of `zwo dev` and by no other), and the Studio puts `globalThis.zwoWorld` in each
phone. With both, the kit hears what changed in that file and calls `Game.become(world)`: what is the same goes on as it was, what
is not takes its new place, and people stay where they are. A package has neither.

The editor is two halves. `sdk/cli/src/world` is what is known and changed, with no screen: `Doc` (the world, its steps and what is
chosen; undoing gives back the same bytes), `Space` (what is under a place, what stands on what), `Reach` (where a person gets, with
the jump of the kit), `wrong.ts` (what does not work, and what puts it right), the ground and its recipes, and what grows.
`sdk/cli/studio/world` is what is seen and touched. The page of the editor is only loaded when a project has a world.

- **Playing** opens the game itself, script included, in a page of its own over the editor, and one falls where one was looking. When
  the script does not open this world, or does not build, it is the world alone, with the kit and nothing more, and one line says
  which of the two it was.
- **What it does not understand** it never takes away. A field of a newer kit, a slip of whoever wrote by hand, a thing that cannot
  be read, all that is over 4,000: whatever nobody changed is written again as it was (`kept.ts`). A file of a newer version, or one
  whose ground cannot be read, is not written at all before whoever builds says so. No more than 4,000 things can be put.
- **The rules** (4.1) are sentences in **Rules**, with what the kit takes them to be where nothing is said.
- **New worlds** are empty ones, or the small games of the templates `world*`, each with the tests that go with it. Several worlds of
  one project are one touch from each other, and one more makes the game open another one, when its script opens only one.
- **Reach** goes from where people begin, over the ground, up what bounces, rides and moves, and says how much is missing to what
  wants to be got to. It knows nothing of running along a wall or of what a script does. With `open(file, { hands: true })` in a
  script it counts 1.3 m more, for the hands.
- **The bar of a phone** is what is seen at once from the worst place, against the most that section 6 allows.
- **Models**: a `.glb` dropped on the world goes to the `public` folder of the project and is the piece `my.<name>`.

## 9. For an agent

`zwo mcp` has the same hands: `world_look` (the ground as heights and kinds, and every thing with its place), `world_see` (a picture
from a side), `world_pieces`, `world_change` (put, change and take away many at once, and the rules of 4.1), `world_ground`, `world_air` and `world_check`
(what is wrong, what is got to, and putting it right by its number). They are `sdk/cli/src/world/agent.ts`, on the functions of the
editor. What has no height stands by itself on what is there. Each call is written at once, so a person with the Studio open sees
it happen, and has one step to undo for each.

## How much a phone is asked for

A game that draws all that a phone can makes it hot, slows down everything else on it and empties its battery (#846). So each kind of phone has a ceiling, in `sdk/world/src/strength.ts`, read from its graphics card and memory:

| | Points per page point | Detail | Pictures a second | Light |
|---|---|---|---|---|
| `weak` (Galaxy J6) | 1 | 0 | 30 | short |
| `middle` (iPhone 7 Plus) | 1.25 | 1 | 60 | short |
| `strong` (iPhone 13 Pro) | 1.5 | 2 | 60 | whole |
| `whole` (a computer) | 2 | 3 | 60 | whole |

`Quality` only goes down from there, and back up to it. A phone that falls to half the pictures by itself is hot or saves its battery: it goes on evenly at 30, with less, and is asked for more again only after minutes. The short light is `LITE` in `seen/glsl.ts`. `Beat` keeps a screen of 120 from having twice as many pictures drawn. A paused world asks for none.

The other games use the same ceilings: `games/sdk/sharp.ts`, and `OF` in `games/leba/src/grade.ts`.
