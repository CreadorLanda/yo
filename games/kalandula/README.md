# Kalandula

A game of ours made only with what creators have: `@zwosocial/world`, `@zwosocial/games` and the world editor of `zwo dev`. The
river rises, and you climb the falls with your friends to the bell by the rainbow. Copy from it whatever you want.

| | |
|---|---|
| `worlds/gorge.ts` | the gorge as numbers. `bun worlds/gorge.ts` writes `gorge.world.json` |
| `stretches/*.world.json` | ten small worlds to open in the editor, 22 m long and 8 m high |
| `src/ledges.ts` | where the seven ledges are, and how high the river is at each second |
| `src/way.ts` | six stretches out of a number, the same ones on every phone |
| `src/bell.ts` | a piece of our own |
| `src/line.ts` | the falls at the side of the screen, with everybody's face |
| `src/sound.ts` | the roar, the drums and the bell, without a sound file |
| `src/main.ts` | the round, the river, and what happens to whoever falls |
| `cover.ts` | the pose for the pictures of the card |
| `tests/` | climbers with no screen |

## How it is made

1. **A place.** Everything in the gorge goes around the ledges of `src/ledges.ts`: the wall steps back there, a torch stands there,
   and the falls are between the first and the last.
2. **Stretches.** `zwo dev`, **World**, and a new world that begins at `[0, 0, 0]` and ends 8 m up at `[0, 8, 22]`. The two pale islands
   at its ends are guides: you see them in the editor, and the game leaves them out. What a kind way goes over has the tag `via`, and
   what a bold one goes over has `atalho`. Only the tests read the tags.
3. **A way out of them.** `wayOf(number)` takes two easy ones, two of the middle and two hard ones, some in a mirror, and `world.lay`
   puts each between its two ledges. The number is a value of the world, so everybody has the same way, and whoever comes later too.
4. **A river.** One phone says each half second how high the water should be: `world.water(river(t), 0.5)`. The height comes only
   from the clock of the round, so when that phone leaves another one goes on and nobody sees it.
5. **Nobody is out.** Whoever swims is thrown back to the last torch that they reached, with `me.carry`. When that one is under water they go to the
   lowest that still burns, and each stretch that they did not climb puts `COSTS` seconds on their time. Each phone does it for its own person.
6. **A round.** `world.rounds` counts, ends and begins again. `world.on('value', 'playing')` and `'over'` are heard on every phone, and
   that is where each one does what is its own: records the run, shows the words, puts the time on the board.
7. **Alone.** The way is the same all day, `world.record()` keeps your best run, and `world.ghost()` runs beside you.
8. **Pieces, sounds and a line of its own.** None of the three is needed to play. They are what makes it this game and not another.

## Is it fair

```bash
bun test                              # eight phones with a bad network, a host who leaves, somebody who comes in the middle
bun tests/one.ts pendulos via 5       # one stretch, five times, each at another moment of what swings
bun tests/many.ts 1 100 via           # a hundred gorges from the bottom to the bell
bun tests/many.ts 1 100 via clumsy    # the same with crooked aim and late fingers
```

The last one is worth more than all the others. A climber who never fails said that every stretch was good, and the clumsy one fell in
one of them nine times out of ten: its logs came down on people who stood still. Now they swing between the stones.

## To see it

`node dev.mjs kalandula 4100` in `games/`, or `zwo dev` here. `?theme=dark&lang=en&color=FF7A59` dresses it.
