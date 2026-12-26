---
name: zwo-game
description: Make or change a web game or a 3D world for Zwo (the messenger), alone or for friends in the same room, in plain JavaScript, Phaser, three.js, Godot, Unity or the kit @zwosocial/world. Use it when somebody asks for a game for Zwo, when a folder has a zwo-game.json or a *.world.json, or when code imports @zwosocial/games or @zwosocial/world.
---

# Make a game for Zwo

A game is a page that runs closed inside the app: it has its own files, and talks to Zwo with `@zwosocial/games`.

## Steps

1. **Say back in one sentence what one does in the game**, with a verb: "one lets go at the right moment to fly further". If you cannot, ask. Then choose:

   | | |
   |---|---|
   | `world` | a place in 3D where people run and jump, with no code. Choose it when they say island, world |
   | `world-course`, `world-coins`, `world-race`, `world-village` | the same, and a game already: parkour, coins against the clock, buggies, a village |
   | `canvas` | one finger, no engine |
   | `phaser`, `three` | with an engine, in two and in three dimensions |
   | `together`, `turns` | several people, at once or one after the other |
   | `godot`, `unity` | if they already work in one of those |

2. **Make it**, and see that it runs before you change it:

   ```sh
   npx zwo new canvas --name "Kites" --yes --no-open
   cd kites
   npx zwo test
   ```

   *It worked if* it says that all passed. `There is no Chrome` means that this machine has none: a 3D world is tested without it, and the others need it.

3. **Read** `README.md` and `src/`. What Zwo gives is in `node_modules/@zwosocial/games/dist/types.d.ts`; for a world, `node_modules/@zwosocial/world/dist/types/api.d.ts`.

4. **Keep the rules apart from the drawing**, in a file that knows nothing of the screen, that goes in fixed steps of time. Then a slow phone plays the same game as a fast one, and a test can play it.

5. **Make the smallest thing that can be played**, and play it. Only then points, sounds, a second level.

6. **Use what the person has**: `zwo.theme`, `zwo.insets`, `zwo.pt`, `zwo.letters`, `zwo.calm`. Stop on `pause`. Offer `zwo.share` only when `zwo.can('share')`.

7. **For friends**, everything that is not only of this phone is in the room:

   ```ts
   import { zwo } from '@zwosocial/games';

   await zwo.ready();
   const room = await zwo.rooms.join();
   if (room) {
     room.me.set('at', [10, 20]);
     for (const player of room.players) console.log(player.name, room.smooth(player, 'at', [0, 0]));
     if (room.isHost && !room.get('begins', 0)) room.set('begins', room.time() + 3000);
   }
   ```

   Then try what breaks games: somebody falls for ten seconds, somebody comes in the middle, the host leaves.

8. **Test it.** Each thing that you say it does is a line in a test:

   ```ts
   import { expect, test } from 'zwo/test';

   test('two people see each other', async ({ play }) => {
     const [yara, kiluanji] = await play(2);
     await yara.tap('50%', '50%');
     expect((await kiluanji.room())?.people).toHaveLength(2);
     expect((await yara.console()).filter((l) => l.level === 'error')).toEqual([]);
   });
   ```

9. **Measure it slow.** With the tools: `phones` with `slow: 4` and `device: "small"`, then `frames`. Under 30 a second, draw less.

10. **Finish:**

    ```sh
    npx zwo test
    npx zwo check
    npx zwo build
    ```

    `build` says how much it weighs. Over 10 MB, say it to the person.

## A 3D world

**Winning needs no code. Do this first**, and write a script only for what is left. `rules` in the world file, beside `things`, says it, and the kit does the count, the clock, the rounds, the winner and the podium:

```json
"rules": { "wins": { "who": "most", "of": "moedas" }, "round": { "lasts": 90 } }
```

| `who` | Wins | The world needs |
|---|---|---|
| `first` | who gets to the finish first | something with `finish` |
| `most`, `fewest` | who has more, or less, of `of` | things whose `take` gives it |
| `last` | the last one standing | somewhere to fall: water, the sky, or `hurt` |
| `longest` | who goes longest without falling | the same, and on an island `"water": { "is": "fall" }` |

Also `"lives": { "n": 3 }`, `"teams": { "colors": ["coral", "sea"] }`, `"back": { "to": "start" }`, `"podium": false`. With the tools, `world_change` takes `rules`.

The world is one file, `src/*.world.json` (`ilha` in the template `world`), and is not written by hand: use the tools of `npx zwo mcp`, in this order.

1. `world_look`: what there is.
2. `world_ground`: the land. An island, hills, a canyon, something flat, or the sky; then raise, flatten, paint.
3. `world_pieces`, to find names, and `world_change`, to put many things at once. What each thing does goes in `does`: `move`, `bounce`, `take`, `check`, `opens`, `send`, `finish`.
4. `world_see` from two sides after each change. Look at the picture: is anything in the air, inside something else, or in a straight line like a shelf?
5. `world_check`: until nobody is left without a way to anything.

Without those tools, add lines to `things` in the file, one for each, and run `npx zwo test`: a piece whose name does not exist, or a number that is too large, is written there as `[world] things[3]…`. The game opens without that thing. `npx zwo check` says the same with the line, and also what nobody gets to and what the rules lack.

Code (`src/main.ts`) is only for what neither the things nor the rules do: `world.rounds()` is the round of the file, and `round.on('start' | 'end' | 'count', …)` adds to it; `world.points` shows a value of yours; `world.podium` calls one when you want; and characters. Test it with `@zwosocial/world/testing`, which needs no Chrome.

People jump 1.6 m up and 4.5 m far. Put a place to come back to (`check`) after each hard part. One comes back to it on falling out of the world, or on touching something with `hurt`: on an island people land on the ground or swim, and nothing sends them back unless the rules say `"water": { "is": "fall" }`.

In a test, what one phone did reaches the others a moment later: `await wait(1)` before you look at them.

## It is done when

- somebody who opens it knows what to do in five seconds, with no text to read;
- the tests pass, with one of two phones if it is for friends;
- `npx zwo check` says "The server takes this.", or only things that you explain;
- you looked at it on a small phone, in dark, and in both languages.

Tell the person how to try it (`npx zwo dev`), and what you would do next. Do not send it: `npx zwo submit` is theirs to type.

## Common mistakes

| | |
|---|---|
| Drawing before `await zwo.ready()` | It goes first |
| `localStorage`, a font from Google, a script from a CDN | `zwo.storage`, and files in the package |
| Moving by frame | Multiply by the seconds that went by |
| Counting for everybody on every phone | On the host, or each person counts their own |
| A score in a variable of the host | In the room: the host may leave |
| Text under the clock of the phone | `zwo.insets`, or `var(--zwo-top)` |
| `Phaser.AUTO` | `Phaser.WEBGL`, with a canvas of yours |
