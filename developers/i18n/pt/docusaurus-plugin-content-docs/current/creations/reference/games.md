---
description: 'Tudo o que o @zwosocial/games exporta: a pessoa, salas, tabelas, progresso e a conversa.'
title: 'Referência: @zwosocial/games'
---

<!-- Made by scripts/gen-reference.ts. Change it in the code, and run "bun run gen:reference". -->

# `@zwosocial/games`

Há uma coisa para importar, `zwo`, e os tipos do que ela dá. Como se usa está em [o SDK em dez minutos](../games/sdk.mdx).

## @zwosocial/games {#games-package}

Para qualquer motor que corra num browser.

### zwo {#zwo}

Zwo, as a game sees it: who plays, the look they chose, rooms with friends, boards, and a little space of its own.

```ts
const zwo: Zwo;
```

```ts
await zwo.ready();
document.body.style.background = zwo.theme.ground;
```

### Can {#can}

What `zwo.can` answers about.

```ts
type Can = 'player' | 'rooms' | 'invite' | 'leaderboard' | 'share';
```

### Card {#card}

A card for the chat. The app shows it to the person, and the person sends it.

```ts
type Card = {
  /** Up to 40 characters. */
  title: string;
  /** Up to 60 characters. */
  text: string;
  /** What was done, as one line drawn over the cover: 2 to 64 points, in thousandths across and down. */
  line?: readonly (readonly [x: number, y: number])[];
  /** Comes back in `zwo.start.data` when a friend opens the card. Up to 4 KB as JSON. */
  data?: unknown;
};
```

### EndReason {#endreason}

Why a room ended: you left, it was closed, somebody took you out, or the network never came back.

```ts
type EndReason = 'left' | 'closed' | 'removed' | 'lost';
```

### Get {#get}

Reads something that was kept. The second argument is what you get when there is nothing.

```ts
interface Get {
  (key: string, other: number): number;
  (key: string, other: string): string;
  (key: string, other: boolean): boolean;
  <T>(key: string, other: T): T;
  <T = unknown>(key: string): T | undefined;
}
```

### Insets {#insets}

What the phone and the strip of the app take from each side, in CSS pixels. Nothing that is touched or read goes there.

```ts
type Insets = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};
```

### Me {#me}

Who is playing.

```ts
type Me = {
  /** The same each time this person plays this game, and another one in every other game. */
  id: string;
  /** Their first name, or "Player" when the game does not have the permission `profile.basic`. */
  name: string;
  /** A small picture, ready for an `<img>`. */
  avatarUrl?: string;
  /**
   * What their character looks like in 3D games, as they made it in Zwo: a short text for `readLook` of `@zwosocial/world`,
   * which draws it by itself. Nothing when the game does not know who they are.
   */
  look?: string;
};
```

### Myself {#myself}

You, in a room.

```ts
interface Myself extends Player {
  /**
   * Sets something of yours that everybody sees, like where you are. Call it as often as you like: only the last value
   * travels, about twenty times a second. Without a value, or with `null`, it is taken out.
   *
   * @example room.me.set('at', [x, y]);
   */
  set(key: string, value?: unknown): void;
}
```

### Player {#player}

Somebody in a room. The same object for as long as they are there.

```ts
interface Player {
  readonly id: string;
  readonly name: string;
  /** A small picture, ready for an `<img>`. */
  readonly avatarUrl?: string;
  /**
   * What their character looks like in 3D games, as they made it in Zwo: a short text for `readLook` of `@zwosocial/world`,
   * which draws it by itself. Nothing when the game does not know who they are.
   */
  readonly look?: string;
  /** Where they sit, from 0 on. `null` when they only watch. */
  readonly seat: number | null;
  /** They came to watch: they see everything and change nothing. */
  readonly watching: boolean;
  /** Their network fell, or their phone is showing something else. They may be back: their seat is kept for 45 seconds. */
  readonly away: boolean;
  /** A colour of their own, the same on every phone. */
  readonly color: string;
  readonly isMe: boolean;
  readonly isHost: boolean;
  /** Something that this player set with `room.me.set`. */
  get: Get;
}
```

### Room {#room}

Friends playing together, on up to eight phones.

```ts
interface Room {
  /** You. */
  readonly me: Myself;
  /** Whoever has a seat, by seat. You are here too, unless you came to watch. */
  readonly players: readonly Player[];
  /** Whoever only watches. */
  readonly watchers: readonly Player[];
  /**
   * The one that decides when only one phone can: who starts, where the ball is. It is the player in the lowest seat,
   * and when they leave, the next one.
   */
  readonly host: Player | null;
  /** You are the host. */
  readonly isHost: boolean;
  /**
   * Hears what happens in the room. Answers with how to stop.
   *
   * @example room.on('message', (from, shot: Shot) => shoot(from, shot));
   */
  on<E extends keyof RoomEvents>(event: E, hear: RoomEvents[E]): Stop;
  /**
   * Sends something to everybody else, in order and without losses. Up to 16 KB and 60 a second.
   *
   * @param how `to`: only to these players. `fast`: may be lost and never waits, for what is old a moment later.
   */
  send(data: unknown, how?: {
    to?: Player | readonly Player[];
    fast?: boolean;
  }): void;
  /**
   * Sets something of the room, for everybody: the round, the board. Anybody may, and the last one written is the one
   * that stays. Whoever comes later gets it too. Without a value, or with `null`, it is taken out.
   */
  set(key: string, value?: unknown): void;
  /** Something of the room. */
  get: Get;
  /** Everything that is set in the room. */
  all(): Record<string, unknown>;
  /**
   * Something that a player sets, as it should be drawn in this frame. The others tell where they are about twenty times
   * a second, and a screen shows sixty: this goes from one value to the next without steps. For yourself, it is what you set.
   *
   * @example const [x, y] = room.smooth(player, 'at', [0, 0]);
   */
  smooth<T extends Smooth>(player: Player, key: string, other: T): T extends number ? number : T;
  smooth<T extends Smooth>(player: Player, key: string): T | undefined;
  /** Milliseconds, on a clock that is the same for everybody. */
  time(): number;
  /**
   * A number from 0 up to 1, the same on every phone. Without a name, each call gives the next one, so every phone has to
   * ask as many times. With a name, it is always the number of that name, also for whoever comes later.
   *
   * @example const card = Math.floor(room.random(`round ${round}`) * 52);
   */
  random(name?: string): number;
  /** Whose turn it is, for games that are played in turns. */
  turns(): Turns;
  /** Leaves the room. The game goes on without it. */
  leave(): void;
}
```

### RoomEvents {#roomevents}

```ts
interface RoomEvents {
  /** Somebody arrived. Whoever was there before you is in `room.players`. */
  join(player: Player): void;
  /** Somebody left for good. */
  leave(player: Player): void;
  /** Somebody's network fell or their phone is showing something else, or they are back: look at `player.away`. */
  away(player: Player): void;
  /** Somebody sat down, or got up to watch. */
  seat(player: Player): void;
  /** Their name, their picture or their `look` came, or is another one: draw them again. */
  person(player: Player): void;
  /** There is another host. `null` while nobody is sitting. */
  host(player: Player | null): void;
  /** Somebody sent this with `room.send`. It comes from another phone: look at it before you use it. */
  message(from: Player, data: unknown): void;
  /** Something of the room changed, by anybody, you included. */
  state(key: string, value: unknown, by: Player | null): void;
  /** A player changed something of their own, with `room.me.set`. */
  player(player: Player, key: string, value: unknown): void;
  /** The turn went to somebody else. Only after `room.turns()`. */
  turn(player: Player | null): void;
  /** The network fell and is back. `missed`: some messages were lost, and the state is all there is to go by. */
  back(how: {
    missed: boolean;
  }): void;
  /** The room is over for you. */
  end(why: EndReason): void;
}
```

### Score {#score}

One line of a board.

```ts
type Score = {
  rank: number;
  name: string;
  score: number;
  me: boolean;
};
```

### Smooth {#smooth}

What `room.smooth` can go through step by step: a number, a list of numbers, or an object of numbers.

```ts
type Smooth = number | readonly number[] | {
  readonly [name: string]: number;
};
```

### Start {#start}

What the message that opened the game brought with it.

```ts
type Start = {
  /** The first name of whoever sent it. */
  from?: string;
  /** The `data` of the card that was opened. It was made on somebody else's phone: look at it before you use it. */
  data?: unknown;
  /** Friends are already waiting in a room: go straight to `zwo.rooms.join()`. */
  room?: boolean;
};
```

### Stop {#stop}

How to stop hearing something.

```ts
type Stop = () => void;
```

### Theme {#theme}

The colours of whoever plays, written like `#5B3DF5`. Every one of them changes when the person changes theme.

```ts
type Theme = {
  /** The person uses the dark one. */
  dark: boolean;
  /** The colour they chose. For what matters most: one thing at a time. */
  main: string;
  /** What to write on `main`. */
  onMain: string;
  /** The opposite of `main`, for the one other thing that has to be seen. In the violet of Zwo it is gold. */
  pop: string;
  /** The floor: what is behind everything. */
  ground: string;
  /** A step up from `ground`: a board, a wall, a panel. */
  card: string;
  /** Words and lines. */
  ink: string;
  /** Words that can wait. */
  dim: string;
};
```

### Turns {#turns}

Whose turn it is. The same on every phone.

```ts
interface Turns {
  /** Whose turn it is now. `null` only when nobody is sitting. */
  readonly player: Player | null;
  readonly isMine: boolean;
  /** How many turns have been played. */
  readonly count: number;
  /**
   * The turn goes on to the next one who is there, or to the one you say. For whoever's turn it is; the host may too, for
   * somebody who takes too long.
   */
  next(to?: Player): void;
}
```

### Zwo {#zwo-type}

Everything a game can ask of Zwo.

```ts
interface Zwo {
  /**
   * Waits for the app to say who is here. Call it before anything else, and draw after it.
   *
   * On a page by itself, without the app, everything still works, so a game can be made with a browser and nothing more.
   */
  ready(): Promise<void>;
  /** The game is inside the app. False on a page by itself. */
  readonly inApp: boolean;
  /** The colours of whoever plays. They are also in CSS: `var(--zwo-ground)`, `var(--zwo-main)`, `var(--zwo-ink)`… */
  readonly theme: Theme;
  /** Where not to put what is touched or read. Also in CSS: `var(--zwo-top)`, `var(--zwo-bottom)`… */
  readonly insets: Insets;
  /** The language of the person, like `pt` or `en`. */
  readonly lang: string;
  /** The person reads Portuguese. */
  readonly pt: boolean;
  /** The person asked for less movement: no shaking, no flashes, no long journeys of the camera. */
  readonly calm: boolean;
  /** How big the person likes letters: 1 is normal, 1.6 is large. Also in CSS: `var(--zwo-letters)`. */
  readonly letters: number;
  /** Nobody is looking: a call rings, or the app is behind another. Stop time and sound. */
  readonly paused: boolean;
  /** What the message that opened the game brought. */
  readonly start: Start | undefined;
  /** Whether something works here, before you offer it: an older app may not have it, or `zwo-game.json` does not ask for it. */
  can(what: Can): boolean;
  /** Who is playing. */
  player(how?: {
    /** You draw people with their `look`. The app may then ask who plays if that is how they want to be seen, and says `look` when they change it. */
    look?: boolean;
  }): Promise<Me>;
  /** Playing with others. */
  readonly rooms: {
    /** Asks the person to play with others. `null` when they said no, or when there is no room to be had. */
    join(): Promise<Room | null>;
  };
  /** The boards that `zwo-game.json` lists. */
  readonly leaderboard: {
    /**
     * Sends a result. Answers with the best of this person and their place, or `null` when it was not kept. `board` may be
     * left out when there is only one.
     */
    submit(result: {
      score: number;
      board?: string;
    }): Promise<{
      best: number;
      rank?: number;
    } | null>;
    /** The first ones of a board, best first. `scope`: this chat (as it is without one), friends, or everybody. */
    top(which?: {
      board?: string;
      scope?: 'chat' | 'friends' | 'all';
      limit?: number;
    }): Promise<Score[]>;
  };
  /** A small space for this game: up to 64 KB and 64 names. It is there next time, on another phone too. */
  readonly storage: {
    get: Get;
    /** Keeps something that JSON can say. False, and a word in the console, when it does not fit. `null` takes it out. */
    set(key: string, value: unknown): boolean;
    remove(key: string): void;
    keys(): string[];
  };
  /** Asks the person to invite friends. True when they invited somebody. */
  invite(): Promise<boolean>;
  /** Asks the person to send a card to the chat. True when it was sent. */
  share(card: Card): Promise<boolean>;
  /** Closes the game. For a button that the person touches: the app has its own way out, always on top. */
  exit(): void;
  /** A small touch of the phone: `light` for a step, `firm` for a hit, `win` for the good moments. */
  haptic(kind: 'light' | 'firm' | 'win'): void;
  /** How much of the game has loaded, from 0 to 1. For a game with a lot to load: the app shows it. */
  progress(done: number): void;
  /**
   * The first picture is on the screen, and the app can take its cover away. If you never say it, it is said for you a
   * second after `ready()`. With the WebGL context that drew it, it also waits for the graphics card.
   */
  painted(gl?: WebGLRenderingContext | WebGL2RenderingContext | null): void;
  /**
   * Hears what happens around the game. Answers with how to stop.
   *
   * @example zwo.on('pause', () => music.pause());
   */
  on(event: 'pause' | 'resume' | 'theme' | 'insets' | 'look', hear: () => void): Stop;
  /** A colour between two others: `zwo.mix(theme.ground, theme.main, 0.2)` is the floor with a fifth of the main colour. */
  mix(a: string, b: string, much: number): string;
}
```
