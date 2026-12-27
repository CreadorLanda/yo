# @zwosocial/world

A 3D world for a game in [Zwo](https://github.com/CreadorLanda/yo), the messenger, that is finished before you write a line: round
places with ground, water, sky and wind, people who run, jump, climb, swim and dance in them, friends who are there too, and things
that move, bounce, open and give points. It stands on [`@zwosocial/games`](../games/README.md) and three.js.

```sh
npm install @zwosocial/world @zwosocial/games three
```

```ts
import { open } from '@zwosocial/world';
import ilha from './ilha.world.json';

const world = await open(ilha, { together: true });
```

That is a game: one walks, jumps, takes coins, falls and comes back, rides the candongueiro, and up to eight friends are in the same
place. The rest is what makes it yours.

- [A place](#a-place)
- [What things do](#what-things-do)
- [Your own rules](#your-own-rules)
- [Rounds](#rounds)
- [Friends](#friends)
- [Your models and your sounds](#your-models-and-your-sounds)
- [Trying it with no screen](#trying-it-with-no-screen)
- [What it weighs](#what-it-weighs)

Everything is in [the contract](../../docs/tech/worlds.md), and in the types, with a line about each thing.

## A place

A world is a file, `something.world.json`. The editor of the Studio writes it, and it can be read and changed by hand:

```json
{
  "format": "zwo.world", "version": 1,
  "name": "Ilha",
  "land": { "side": 80, "cells": 32, "water": -1, "beyond": "sea" },
  "sky": { "look": "theme" },
  "starts": [{ "at": [0, 0, 12], "turn": 180 }],
  "things": [
    { "piece": "tree.baobab", "at": [14, 0, -6], "size": 1.2 },
    { "piece": "pad.round", "at": [4, 2, 0], "color": "main", "does": { "move": { "by": [0, 4, 0], "in": 3 } } },
    { "piece": "coin", "at": [4, 7.4, 0], "tags": ["moeda"] },
    { "piece": "car.candongueiro", "at": [-8, 0, 4] },
    { "piece": "gate.finish", "at": [0, 0, -30], "turn": 180 }
  ]
}
```

Metres, `y` up, seconds, and degrees. A person is 1.6 m tall, runs at 6.2 m/s, jumps 1.6 m up and 4.5 m far. What is wrong in the
file never stops the game: it is put right, and said in the console with its line and what to write instead.

The kit has 118 pieces, all of them round. `sky.look` is `theme` (the light of whoever plays), `morning`, `noon`, `sunset`, `night`,
`storm` or `dream`.

## What things do

With no code: `move`, `spin`, `swing`, `blink`, `crumble`, `bounce`, `push`, `slip`, `climbs`, `swims`, `take`, `check`, `hurt`, `finish`, `send`,
`opens`, `button`, `says`, `sits`, `rides`, `sound`. [What each one takes](../../docs/tech/worlds.md#4-what-things-do). What moves by itself
follows the clock of the room, and is at the same place on every phone.

## Your own rules

```ts
world.on('take', 'moeda', (who) => who.say('+1'));
world.on('touch', 'vulcao', (who) => who.push([0, 12, 0]));
world.on('press', 'sino', (who, bell) => {
  bell.shake();
  world.message({ pt: `${who.name} tocou o sino`, en: `${who.name} rang the bell` });
});
world.each(5, () => world.spawn({ piece: 'fruit.mango', at: [Math.random() * 20 - 10, 12, 0] }));

const tia = world.bot({ name: 'Tia Zita', at: [3, 0, 3], says: { pt: 'Queres maruvo?', en: 'Some palm wine?' } });
tia.on('press', (who) => tia.follow(who));
```

Every phone runs the same script. What a person does is heard once, on their own phone, and what the code changes there is seen by
everybody. What nobody does, like `each`, is heard on one phone. So nothing has to be sent, and nothing happens twice.

`'moeda'` is a name, a tag or a piece: whatever of the three you wrote in the file.

## Rounds

```ts
const race = world.rounds({ least: 2, count: 3, lasts: 120 });
race.on('start', () => race.gather());
world.on('finish', (who) => race.arrive(who));
race.on('end', (places) => world.podium(places));
```

It waits for two people, counts, plays, puts the first three on a podium, and begins again. Without somewhere to arrive, whoever has more
of a value wins (`by: 'golos'`), or the last one who is not `out()`.

## Friends

```ts
world.me.add('pontos', 1); // Something of a person. Everybody sees it.
world.set('porta', 'aberta'); // Something of the world. The last word counts.
world.add('golos', 1); // A number that many add to. None is lost.
world.on('value', 'porta', (is) => console.log(is));
```

Whoever comes in the middle finds everything as it is, somebody whose network falls is faded until they are back, and if the phone
that decides leaves, another one goes on. Alone, all of it works the same. To play with yourself, open the page with `?room=1` in two tabs.

## Your models and your sounds

```ts
await world.model('casa.glb', { high: 5 });
world.add({ piece: 'my.casa', at: [10, 0, -4] });
world.sound('sino.mp3', { at: [10, 4, -4] });
world.music('festa.mp3', { loud: 0.4 });
```

A model is glTF in one file, also packed with meshopt, with its pictures and its animation. What can be touched is made from it. For
whoever knows three.js, `world.scene`, `world.camera3`, `world.renderer` and `world.on('frame', …)` are there.

## Trying it with no screen

```ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { play } from '@zwosocial/world/testing';

test('the second one sees the coin of the first', async () => {
  const { phones: [yara, kiala], wait } = await play('src/main.ts', ['Yara', 'Kiala'], { network: { delay: 120, loss: 3 } });
  yara.go([4, 0]);
  await wait(2);
  assert.equal(kiala.sees('Yara').get('moedas'), 1);
});
```

With `{ looks: { Yara: '1.s2h7k0f3t8b0o4w5n10.D9553F.F1E7D2' } }` somebody has the character that they made. Otherwise it comes out of their id.

The same physics and the same rooms, in Node or Bun, in a time of its own: a minute of playing takes a moment, and always goes the same
way. It needs `esbuild` to put your script together.

## What it weighs

A game with nothing in it but the kit is 692 KB to download, three.js included. `node build.mjs --check` says how much of it is what.
A world runs in web views from Chrome 97 and iOS 16 on: its physics is WebAssembly, and the closed page of a game cannot let it run in
an older one. The code itself can be read by a phone of 2020, and there the person is told what to update. The kit measures itself while it runs, and draws less where a phone cannot keep up.

## In this folder

```sh
bun install && (cd ../games && bun install && bun run build)
bun test             # everything that can be worked out, and games on two to eight phones
bun run types
bun run yard         # a world with one of everything: http://localhost:58500, and /two.html for two phones side by side
bun run look sheet play     # pictures of the pieces
bun run browser      # hands, keys, words, sound and files, in the closed frame of the app
bun run package      # the package, used from an empty folder
bun run physics      # builds the physics again, with Rust
```

MIT. The physics are [Rapier](https://rapier.rs), by Dimforge, under the Apache License 2.0 (`physics/NOTICE`).
