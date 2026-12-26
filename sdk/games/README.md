# @zwosocial/games

Bring a web game to [Zwo](https://github.com/CreadorLanda/yo), the messenger: who is playing, rooms with friends, boards,
progress that follows the person to another phone, and the colours of whoever plays. Any engine that runs in a browser will
do. 13 KB, no dependencies, with types.

```ts
import { zwo } from '@zwosocial/games';

await zwo.ready();
document.body.style.background = zwo.theme.ground;

const room = await zwo.rooms.join();
room?.on('message', (from, data) => console.log(from.name, data));
```

Using Godot or Unity? They have packages of their own: [Godot](../godot/README.md), [Unity](../unity/README.md).

- [Five minutes](#five-minutes)
- [A game that you already have](#a-game-that-you-already-have)
- [Without a bundler](#without-a-bundler)
- [What there is](#what-there-is)
- [Playing together](#playing-together)
- [The page by itself](#the-page-by-itself)
- [What the page of a game may do](#what-the-page-of-a-game-may-do)
- [Limits](#limits)

## Five minutes

You need [Node](https://nodejs.org) 20 or newer.

```sh
npx zwo new
```

It asks what you want to start from and what it is called. Then the Studio opens, with your game running on a phone. Every
one of these is a small game that is already finished, so there is something to change from the first minute:

| Template | What it is |
|---|---|
| `canvas` | One finger, no engine: a child swings from kite to kite |
| `phaser` | Phaser 4, with physics: cut strings of beads |
| `three` | Three.js: a canoe down a river at sunset |
| `together` | Real time for 2 to 8, with people who watch: hot potato |
| `turns` | In turns, for two: ouri, the sowing game |
| `godot`, `unity` | The same, from those editors |

Now change something. In `canvas`, open `src/world.ts`, make `GRAVITY` half of what it is, and save: the phones in the Studio
have it at once, and stay where they were. Open a second phone in the Studio to play with yourself, or point the camera of
your own phone at the code.

```sh
npx zwo check     # what the server would say
npx zwo submit    # sends it to the review
```

## A game that you already have

1. **Add the SDK** and wait for it before you draw:

   ```sh
   npm install @zwosocial/games
   ```

   ```ts
   import { zwo } from '@zwosocial/games';

   await zwo.ready();
   startMyGame();
   ```

2. **Say what your game is**, in a `zwo-game.json` beside your `index.html`. This is all that has to be there; every field is
   in [the reference](../../docs/tech/creators.md#13-zwo-gamejson).

   ```json
   {
     "format": "zwo.game", "version": 1,
     "id": "com.example.race", "release": "1.0.0",
     "name": "Race",
     "about": { "pt": "Chega primeiro.", "en": "Be first." },
     "category": "racing",
     "icon": "icon.png", "cover": "cover.png",
     "entry": "index.html", "orientation": "portrait",
     "permissions": ["storage"],
     "network": [], "age_rating": "4+", "locales": ["pt", "en"]
   }
   ```

   What needs a permission: `zwo.player` is `profile.basic`, `zwo.storage` is `storage`, `zwo.rooms` is `rooms`,
   `zwo.leaderboard` is `leaderboard`, `zwo.share` is `share`. If you forget one, the console says which.

3. **Run it in the Studio**, on the folder that your bundler writes, or on your files if you have none:

   ```sh
   npx zwo dev ./dist
   ```

What people meet with each engine:

| | |
|---|---|
| **Phaser** | Give it a canvas of yours and `type: Phaser.WEBGL` or `Phaser.CANVAS`. |
| **PixiJS** | `import 'pixi.js/unsafe-eval'` before anything else: a closed page makes no code out of text. |
| **three.js** | For web views from before 2021, bring the two lines of [`old-phones.ts`](../cli/templates/three/src/old-phones.ts). |
| **Babylon.js, PlayCanvas** | Put the decoders (Draco, Basis, Ammo) in your own folder: nothing comes from another site. |
| **Construct, GDevelop, Cocos** | Export to HTML5, put `zwo.js` in the folder, and see [Without a bundler](#without-a-bundler). |

## Without a bundler

The folder [`examples/pirilampos`](examples/pirilampos) is a whole game with nothing to install or to build: a page, a script
and the SDK. Copy it and open `index.html` in a browser. Open it twice, with `?room=1` at the end of both addresses, and the
two tabs play together.

```html
<script src="zwo.js"></script>
<script src="game.js"></script>
```

`zwo.js` makes `zwo` for every script after it. Keep `zwo-alone.js` beside it: it stands in for the app when there is none.
Both are in `dist/` of the package.

## What there is

Everything is in the types, with a line about each one, so your editor is the reference. This is how it fits together.

### The person

```ts
await zwo.ready();                   // before anything else
zwo.theme.main                       // the colour they chose, and more that go with it
zwo.insets.top                       // where the phone and the strip of the app are: nothing to touch or to read there
zwo.pt, zwo.lang                     // their language
zwo.letters                          // how big they like letters: 1 to 1.6
zwo.calm                             // they asked for less movement
const { id, name, avatarUrl } = await zwo.player();
```

`look` is their character, the one that they made in Zwo and that is them in the 3D games: a short text. [`@zwosocial/world`](../world/README.md)
draws it by itself. To draw it yourself, ask for it, and `readLook` of that package says what is in it:

```ts
let { look } = await zwo.player({ look: true });           // only a game that asks has it, here and in a room
zwo.on('look', async () => ({ look } = await zwo.player({ look: true })));   // they made themselves anew
room.on('person', (player) => drawAgain(player));           // a name, a picture or a look came late, or is another one
```

Whoever does not show their character to your game has one that is only of your game. You are not told which it is.

`theme` has `main` and `onMain` (what to write on it), `pop` for the one other thing that has to be seen, `ground` and `card`
for what is behind, `ink` and `dim` for words, and `dark`. `zwo.mix(a, b, 0.2)` gives the ones between. All of it is also in
CSS, and changes by itself when the person changes theme:

```css
body {
  color: var(--zwo-ink);
  background: var(--zwo-ground);
  padding-top: var(--zwo-top);
  font-size: calc(17px * var(--zwo-letters));
}
```

What you draw by hand hears it: `zwo.on('theme', redraw)`, `zwo.on('insets', redraw)`.

### Keeping things

```ts
const level = zwo.storage.get('level', 1);     // the 1 is for when there is nothing yet
zwo.storage.set('level', level + 1);
```

It is there next time, on another phone too, and it is encrypted where it is kept. `localStorage` is not there in the app.

### Boards

```ts
await zwo.leaderboard.submit({ score: 1200 });        // { best, rank } or null
await zwo.leaderboard.top({ limit: 10 });             // [{ rank, name, score, me }]
```

The boards, and which way is better, are in `leaderboards` of `zwo-game.json`. With more than one, say which: `{ board: 'time', score }`.
Without a `scope`, it is the board of the chat
that the game was opened from.

### The chat

```ts
await zwo.share({ title: 'Race', text: '1:02', data: { seconds: 62 } });
```

The person sees the card first, and sends it or not. When a friend opens it, `zwo.start` has `from` and your `data`. It comes
from another phone, so look at it before you use it.

`zwo.invite()` asks the person to bring friends into the room.

### Good manners

```ts
zwo.on('pause', () => music.pause());     // a call rings, or the app is behind another
zwo.on('resume', () => music.play());     // `zwo.paused` says which
zwo.haptic('light');                      // 'light' for a step, 'firm' for a hit, 'win' for the good moments
zwo.progress(0.4);                        // for a game with a lot to load: the app shows it
zwo.painted(gl);                          // the first picture is there, and the app takes its cover away
```

If you never say `painted`, it is said for you a second after `ready()`. Sound only starts after a touch: that is a rule of
phones, and not of Zwo.

Nothing here ever throws at your game. What cannot be done answers `null` or `false`, and the console says why, once. To know
before you offer it: `zwo.can('rooms')`.

## Playing together

```ts
const room = await zwo.rooms.join();       // null when the person said no
if (!room) return playAlone();
```

There are seats for up to 8 and room for more people who only watch. Nobody has a server to run: the phones talk to each
other, sealed, through ours.

**Something of yours** that everybody sees, like where you are:

```ts
room.me.set('at', [x, y]);                          // in every frame, if you like: only the last one travels
for (const player of room.players) {
  const [x, y] = room.smooth(player, 'at', [0, 0]); // the same, going from one value to the next
  draw(player.color, player.name, x, y);
}
```

**Something of the room**, that is the same for all and is there for whoever comes later:

```ts
room.set('round', room.get('round', 0) + 1);
room.on('state', (key, value, by) => { … });
```

**Something that happens**, once:

```ts
room.send({ shot: [x, y, angle] });
room.on('message', (from, data) => { … });
```

**When one phone has to decide** (who starts, where the ball is), it is the host. When the host leaves, or puts something
else in front of the game, there is another one, and it goes on from what the room knows:

```ts
if (room.isHost && everybodyIsReady()) room.set('begins', room.time() + 3000);
```

`room.time()` is the same clock for everybody, and `room.random('round 3')` the same luck, so most of the time nobody has to
be told anything.

**Taking turns:**

```ts
const turns = room.turns();
if (turns.isMine) {
  room.set('board', play(board, move));
  turns.next();                            // jumps over whoever left
}
room.on('turn', (player) => { … });
```

**People come and go.** `player.away` is somebody whose network fell: their seat is kept for 45 seconds, so show them faded
and go on. `leave` is for good. When it was your network, everything you missed comes by itself, and `back` says so. Whoever
only watches has `room.me.watching`, and what they set goes nowhere.

To try it: more phones in the Studio, or two tabs of a browser with `?room=1` at the end of the address. The Studio can also
make the network as bad as you want.

## The page by itself

Without the app, everything still works: a person called "Player", progress in `localStorage`, boards with only you, and a
room for the tabs that have the same `?room=` in their address. The address also dresses the page, to see your game as others
will:

| | |
|---|---|
| `?theme=dark` `&color=FF7A59` | their theme |
| `&lang=en` `&letters=1.6` `&calm` | how they read |
| `&top=48` `&bottom=20` | what the phone takes |
| `&room=1` `&name=Yara` `&watch` | playing with other tabs, or only watching |

## What the page of a game may do

A game runs in a page that is closed: it has its own files, and nothing else. That is why people open one from somebody they
do not know, and why there is so little to ask them.

- Everything it needs is in its folder. Talking to a server of yours takes the permission `network`, with the name of the
  server in `zwo-game.json`, and people are told.
- No code out of text (`eval`, `new Function`), and no pages inside the page.
- No `localStorage`, no cookies, no IndexedDB: use `zwo.storage`.
- No camera, no microphone, no place.
- WebAssembly, WebGL and workers are all there.

The oldest phones that run Zwo have the web view of Chrome 83 and Safari 15.1. `zwo dev` and `zwo build` write for those. With
a bundler of your own, set the target to `['chrome83', 'safari15.1']`.

## Limits

| | |
|---|---|
| A game | 120 MB, 2,000 files, 80 MB each. On mobile data, less than 10 MB is what people wait for |
| `zwo.storage` | 64 KB, 64 names |
| A room | 8 seats, 16 people in all |
| `room.set` | 64 KB for the whole room, 16 KB each |
| `room.me.set` | 8 KB for all that is yours |
| `room.send` | 16 KB each, 60 a second |
| A card | title 40 characters, text 60, `data` 4 KB |

What goes over a limit is left out, and the console says so.

## Working on the SDK

```sh
bun install
bun run build       # dist/, and the copies that the engines and the example carry
bun run types
bun run test        # the line, rooms, a bad network, with the app's own code on the other side
bun run browser     # in a real Chrome: the app, a web view, tabs, a file
bun run templates   # every template, on the oldest phone that there is
```

MIT. The line between a game and the app is in [docs/tech/creators.md](../../docs/tech/creators.md), sections 5 and 6.
