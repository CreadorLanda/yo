---
description: 'O que um teste pode fazer: os telemóveis de um mod, as pessoas de um mundo, e os jogadores de um jogo web.'
title: 'Referência: testes'
---

<!-- Made by scripts/gen-reference.ts. Change it in the code, and run "bun run gen:reference". -->

# Referência: testes

Três maneiras de experimentar sem mãos: [um mod](../mods/testing.mdx), [um mundo 3D](../worlds/rounds.mdx#um-teste-que-joga-por-ti) e [um jogo web](../games/sdk.mdx#um-teste-que-o-joga). Todas correm com `npx zwo test`.

## @zwosocial/mod/testing {#mod-testing}

Telemóveis no terminal, para mods.

### group {#group}

```ts
const group: MakeGroup;
```

### phone {#phone}

```ts
const phone: MakePhone;
```

### Sent {#sent}

```ts
type Sent = { text: string; type?: string; data?: unknown; from: string };
```

### Did {#did}

Something that the app did because the mod asked for it.

```ts
type Did =
  | { what: 'effect'; name: string }
  | { what: 'toast'; text: string; kind: string }
  | { what: 'confirm'; title: string }
  | { what: 'insert'; text: string }
  | { what: 'haptic' | 'close' }
  | { what: 'sound'; file: string }
  | { what: 'net'; url: string; method: string };
```

### Page {#page}

What a mod draws in one place: a message, a page, a sheet.

```ts
type Page = {
  /** All the words in it, one line for each piece. */
  text(): string;
  /** There is something with these words, or this label, to press or to write in. */
  has(label: string): boolean;
  /** Presses a button, or anything with `onPress` that has these words. */
  press(label: string): void;
  /** Writes in the `Input` with this label or placeholder. */
  write(label: string, text: string): void;
  /** Turns a `Switch`, moves a `Slider`, picks in a `Choice`. */
  set(label: string, value: string | number | boolean): void;
  /** Lets the first `Canvas` run for this long, and says how many numbers its last picture has. None: nothing is drawn. */
  run(seconds?: number, size?: { width: number; height: number }): Promise<number>;
  touchCanvas(kind: 'down' | 'move' | 'up', x: number, y: number): void;
  /** The tree in short, to look at when a test fails. */
  tree(): string;
  /** It left the screen. */
  close(): void;
};
```

### Phone {#phone-type}

```ts
type Phone = {
  readonly name: string;
  /** `/name`, with what was written after it. */
  command(name: string, text?: string, options?: Record<string, string | number>): void;
  /** A button in the "+", by its id or its place. */
  button(which?: string | number): void;
  /** What the mod does with a message that somebody picked, by its id or its place. */
  action(which: string | number, message: { text: string; from?: string }): void;
  /** The page or the sheet that was opened last. */
  page(): Page;
  /** A screen that the mod keeps in the app (`app.addScreen`). */
  screen(id: string): Page;
  /** A message of the mod, as it is drawn on this phone. */
  message(sent: Sent): Page;
  /** What this person would send after the mod changed it. */
  compose(text: string): Promise<string>;
  readonly sent: Sent[];
  readonly did: Did[];
  /** What it kept in `storage`. */
  readonly kept: Record<string, unknown>;
  /** The console of the mod, with what went wrong in it. */
  readonly logs: string[];
  /** Why it was stopped, if it was. */
  over(): string | null;
};
```

### Options {#options}

```ts
type Options = {
  /** Two make a direct chat, more make a group. */
  people?: readonly string[];
  lang?: 'pt' | 'en';
  dark?: boolean;
  /** What they say no to. Everything in the manifest is allowed, if this is not said. */
  denied?: readonly string[];
  kept?: Record<string, unknown>;
  /** What the network answers. */
  net?: (request: { url: string; method: string; body?: string }) => { status?: number; json?: unknown; text?: string } | Promise<{ status?: number; json?: unknown; text?: string }>;
};
```

### Group {#group-type}

```ts
type Group = {
  phones: Phone[];
  /** Waits until there is nothing on the way: messages and what was shared have reached everybody, and were drawn. */
  settle(): Promise<void>;
  /** Lets time go by on all of them, with their timers. It takes no time at all: `wait(60_000)` is a minute for the mod. */
  wait(ms: number): Promise<void>;
};
```

### MakeGroup {#makegroup}

A group with the mod on every phone. `entry` is its first file, or the script itself. Yara, Kiala and Nzinga, if nobody is named.

```ts
type MakeGroup = (entry: string | { source: string }, people?: readonly string[], options?: Omit<Options, 'people'>) => Promise<Group>;
```

### MakePhone {#makephone}

One phone. The others of the chat are there, and have no mod.

```ts
type MakePhone = (entry: string | { source: string }, options?: Options) => Promise<Phone & Pick<Group, 'settle' | 'wait'>>;
```

## @zwosocial/world/testing {#world-testing}

Um mundo sem ecrã, com um tempo só seu.

### play {#play}

Opens a game on as many phones as there are names. `what` is the file that begins it, a world file, or a function with the
script in it.

```ts
function play(what: string | Script | format.WorldFile | object, names?: readonly string[], how?: PlayHow): Promise<Test>;
```

### Phone {#phone-type-type}

The hands, the eyes and the ears of somebody who plays in a test.

```ts
class Phone {
  private readonly lab;
  readonly name: string;
  readonly watching: boolean;
  /** What was written on the screen, and what was heard, in order. */
  readonly read: string[];
  readonly heard: Sounded[];
  readonly shared: unknown[];
  /** What the button beside the thumb does now. */
  offers: string | null;
  /** The points in the corner. */
  readonly points: Record<string, number>;
  /** What each one said over their head, as it is seen here. */
  readonly said: {
    who: string;
    words: string;
  }[];
  readonly puffs: {
    kind: string;
    at: V3;
  }[];
  readonly buttons: Map<string, string>;
  private to;
  private way;
  private jumps;
  get world(): World;
  get me(): Person;
  get at(): V3;
  get state(): import("../seen.js").Doing;
  get get(): Person['get'];
  /** Somebody else, as this phone sees them now. */
  sees(name: string): Person;
  /** Goes there, in a straight line: `[x, z]`, `[x, y, z]`, or the name of a thing or of a person. They stop when they arrive. */
  go(to: readonly [x: number, z: number] | V3 | string, how?: 'walk' | 'run', near?: number): void;
  /** Pushes the stick that way and leaves it there. Degrees: 0 is +z and 90 is +x. */
  push(degrees: number, much?: number): void;
  stop(): void;
  /**
   * Goes over the things with this name or tag, in the order of the file, as somebody who has done it before: jumps where the
   * ground ends, waits for what moves, and goes on from where they are put back when they fall.
   */
  through(which: string, { seconds }?: {
    seconds?: number;
  }): Promise<Through>;
  /** Presses the jump, and holds it for so many seconds. */
  jump(held?: number): void;
  /** Presses the button beside the thumb: what it does is in `offers`. */
  press(): void;
  /** Presses one of the buttons of the game, by its words. */
  button(words: string): void;
  /** Says one of the phrases. */
  say(words: string): void;
  phrases: readonly string[];
  play(move: Move): void;
  /** Another network for this phone alone. */
  network(how: Network): void;
  /** Its network falls for so many seconds, and comes back by itself. */
  falls(seconds: number): void;
  /** Leaves for good. */
  leaves(): void;
  private readonly bubbles;
}
```

### Network {#network}

A table where phones play, with no server and no time of its own. It does what the app does (sections 6.2 to 6.4 of
the contract of rooms): packets twenty times a second, the last one written wins, whoever sits first decides, and a phone
that falls gets what it missed. On the other side is the very room of `@zwosocial/games`.

```ts
type Network = {
  /** How long news takes, in ms, and how uneven that is. */
  delay?: number;
  jitter?: number;
  /** How many of a hundred packets have to be sent again. */
  loss?: number;
};
```

### Sounded {#sounded}

```ts
type Sounded = {
  at: number;
  name: string;
};
```

### PlayHow {#playhow}

```ts
type PlayHow = {
  /** The network of all of them, until a phone gets its own. */
  network?: Network;
  /** The same number gives the same luck. */
  seed?: number;
  lang?: 'pt' | 'en';
  /** Where the files of the game are. */
  folder?: string;
  /** What each one looks like, by name, as they made themselves in Zwo. The others are the ones that come out of their id. */
  looks?: Readonly<Record<string, string>>;
};
```

### Script {#script}

What a script is given, when it is written in the test itself.

```ts
type Script = (on: {
  open: (file: unknown, how?: OpenHow) => Promise<World>;
  zwo: Zwo;
}) => unknown;
```

### Test {#test}

The phones of a test, and their time.

```ts
type Test = {
  readonly phones: Phone[];
  /** Lets this many seconds go by. */
  wait(seconds: number): Promise<void>;
  /** Lets time go by until something is so, and fails if it is not after so many seconds. */
  until(what: () => unknown, seconds?: number, words?: string): Promise<void>;
  /** One more phone: somebody who comes when it has long begun, or who only watches. */
  joins(name: string, how?: {
    watch?: boolean;
  }): Promise<Phone>;
  close(): void;
};
```

### De que são feitos {#world-testing-inside}

Aparecem nos tipos de cima, e não se exportam.

#### Group {#group-type-type}

```ts
type Group = 'nature' | 'land' | 'houses' | 'street' | 'play' | 'things' | 'light' | 'water' | 'rides';
```

#### Through {#through}

Goes over some things of a world, one after the other, as somebody would who has done it before: runs, jumps where the
ground ends, waits for what is on its way, and goes on from where they are put back when they fall.

```ts
type Through = {
  arrived: boolean;
  falls: number;
  seconds: number; /** How many of them they got to. */
  got: number;
};
```

## zwo/test {#zwo-test}

Jogos web, jogados no Chrome.

### expect {#expect}

```ts
function expect(got: unknown): Expects;
```

### test {#test-type}

```ts
const test: Test;
```

### At {#at}

A place on a phone: in its points, or in parts of the screen, as in `'50%'`.

```ts
type At = number | `${number}%`;
```

### PhoneSet {#phoneset}

How a phone is set.

```ts
type PhoneSet = {
  /** The id of one of the themes of the app, like `coral-dawn`. */
  theme: string;
  dark: boolean;
  device: 'small' | 'common' | 'iphone' | 'tablet';
  /** Lying on its side. */
  turned: boolean;
  lang: 'pt' | 'en';
  /** How big the letters are: 1, 1.3 or 1.6. */
  letters: number;
  /** The person asked for less movement. */
  calm: boolean;
  net: 'good' | 'mobile' | 'bad' | 'none';
  /** How many times slower than this computer. */
  slow: number;
  /** What their character looks like in 3D games, as the person made it: the short text of `player.look`. */
  character: string;
};
```

### Player {#player}

One phone, and whoever holds it.

```ts
interface Player {
  readonly id: number;
  readonly name: string;

  /** Touches something: a selector, `'#start'`, or words, `'text=Start'`. Waits for it to be there. */
  tap(what: string): Promise<void>;
  /** Touches a place. */
  tap(x: At, y: At): Promise<void>;
  /** Keeps a finger down for so many ms. */
  hold(at: readonly [x: At, y: At], ms: number): Promise<void>;
  /** Goes through some points with a finger, in so many ms (250). */
  drag(points: readonly (readonly [x: At, y: At])[], ms?: number): Promise<void>;
  /** Presses a key, for games that are also played in a browser. */
  key(key: string, ms?: number): Promise<void>;

  /** Waits until something can be seen, and answers with its words. */
  see(what: string, how?: { within?: number }): Promise<string>;
  /** Waits until a function, run in your game, answers with something. */
  see<R>(what: () => R, how?: { within?: number }): Promise<R>;
  /** Whether something can be seen now. */
  sees(what: string): Promise<boolean>;
  /** Runs a function in your game and answers with what it gives. It sees what your game sees, and nothing of the test. */
  eval<A extends unknown[], R>(f: (...given: A) => R | Promise<R>, ...given: A): Promise<R>;
  /** A picture of the screen, as a PNG. */
  shot(): Promise<Uint8Array>;
  /**
   * Compares the screen with the picture kept in `tests/pictures/<name>.png`, and keeps it the first time.
   * `off`: how much of it may be different, from 0 to 1 (0.01). `zwo test --update` keeps them again.
   */
  looksLike(name: string, how?: { off?: number }): Promise<void>;

  /** What was written to the console on this phone, and what broke. */
  console(): Promise<{ level: string; text: string; times: number; at?: { file: string; line: number } }[]>;
  /** How it runs, in the last minute. `openedIn`: ms to the first picture. */
  frames(): Promise<{ fps: number; worst: number; long: number; memory: number | null; openedIn: number | null }>;
  /** What the game keeps on this phone, with zwo.storage. */
  kept(): Promise<Record<string, unknown>>;
  /** What this phone knows of the room: who is there, who decides, and what everybody set. */
  room(): Promise<{ me: string; host: string | null; people: { id: string; name: string; seat: number | null }[]; state: Record<string, unknown>; mine: Record<string, Record<string, unknown>> } | null>;

  /** The best scores of a board, or of the first one. */
  scores(board?: string): Promise<{ rank: number; name: string; score: number; me: boolean }[]>;

  /** Changes how the phone is: its theme, its size, its language. */
  set(more: Partial<PhoneSet>): Promise<void>;
  /** Another network. */
  network(net: PhoneSet['net']): Promise<void>;
  /** Loses the network for so many ms. It answers at once: the test goes on meanwhile. */
  fall(ms: number): Promise<void>;
  /** A call rings, and the game is told to stop. */
  ring(): Promise<void>;
  hangUp(): Promise<void>;
  /** Goes back to the chat. The game is closed. */
  leave(): Promise<void>;
  /** Opens the game again: by itself, from what somebody sent, or at the table where the others are. */
  enter(start?: { from?: string; data?: unknown; room?: boolean }): Promise<void>;
  /** Opens the game anew, as after a new version. */
  reload(): Promise<void>;
  /** Only watches, or sits down to play. */
  watch(yes?: boolean): Promise<void>;
  /** Says yes or no to what the game asks: to send a card (and answers with it), to open a table, to invite somebody. */
  answer(yes: boolean): Promise<unknown>;
}
```

### Color {#color}

A colour, each part from 0 to 255. `light`: how bright it looks, from 0 to 1.

```ts
type Color = { r: number; g: number; b: number; a: number; hex: string; light: number };
```

### Drawn {#drawn}

What came out of a filter, point by point.

```ts
interface Drawn {
  readonly width: number;
  readonly height: number;
  /** The colour of a point: `at(10, 20)`, or `at('50%', '50%')`. */
  at(x: At, y: At): Color;
  /** The colour of all of it, or of a part: `[x, y, width, height]`. */
  average(part?: readonly [x: At, y: At, width: At, height: At]): Color;
  /** How different it is from another one, from 0 to 1. */
  differs(other: Drawn): number;
  /**
   * Compares it with the picture kept in `tests/pictures/<name>.png`, and keeps it the first time.
   * `off`: how different it may be, from 0 to 1 (0.01). `zwo test --update` keeps them again.
   */
  looksLike(name: string, how?: { off?: number }): void;
  png(): Uint8Array;
}
```

### DrawHow {#drawhow}

```ts
type DrawHow = {
  /** `friends`, `bay` or `table`, which the Studio has too; a colour, `'#808080'`; or the path of a picture of yours. `friends`, when it is not said. */
  picture?: string;
  /** In points. 240 wide, when it is not said, and 64 by 64 for a colour. */
  size?: readonly [width: number, height: number];
  /** The seconds that have gone by, for what moves by itself. */
  time?: number;
  /** Where the finger is, from 0 to 1 across and down. Nowhere, when it is not said. */
  touch?: readonly [x: number, y: number] | null;
  /** What makes one time different from another, from 0 to 1. */
  seed?: number;
};
```

### FilterBench {#filterbench}

The filter of this project, drawn as a phone draws it.

```ts
interface FilterBench {
  /** The controls that people move. */
  readonly controls: readonly { id: string; name: { pt: string; en: string }; min: number; max: number; start: number }[];
  /** Draws it. The controls that are not said are where they begin. */
  draw(controls?: Record<string, number>, how?: DrawHow): Promise<Drawn>;
  /** The same picture with no filter on it. */
  plain(how?: DrawHow): Promise<Drawn>;
}
```

### WornTheme {#worntheme}

One side of a theme, with everything that it did not say as the app fills it in.

```ts
interface WornTheme {
  readonly colors: Readonly<Record<string, string>>;
  readonly chat: Readonly<Record<string, string>>;
  readonly layout: Readonly<Record<string, unknown>>;
  /** The path of the picture behind the chat. */
  readonly wallpaper: string | null;
  /** How well one colour is read over another, from 1 to 21, by their names or as `#RRGGBB`. Words are read with no effort from 4.5 on. */
  contrast(ink: string, on: string): number;
  /** What the Studio says that can hardly be read where the app uses it, each with the nearest colour that can. */
  hard(): { ink: string; on: string; ratio: number; better: string }[];
}
```

### ThemeBench {#themebench}

The theme of this project, read as the app reads it.

```ts
interface ThemeBench {
  readonly light: WornTheme;
  readonly dark: WornTheme;
}
```

### Given {#given}

```ts
type Given = {
  /** In the project of a filter. */
  filter: FilterBench;
  /** In the project of a theme. */
  theme: ThemeBench;
  /**
   * Puts so many phones there, from 1 to 8, each with its first picture. With two or more, a game that asks for
   * `rooms` opens at the same table for all of them, and the first one decides. `room: false`: each opens by itself.
   */
  play(phones?: number, how?: Partial<PhoneSet> & { room?: boolean }): Promise<Player[]>;
  /** Waits for so many ms. Waiting for something with `see` is quicker, and never too short. */
  wait(ms: number): Promise<void>;
};
```

### Body {#body}

```ts
type Body = (given: Given) => Promise<void> | void;
```

### TestOptions {#testoptions}

```ts
type TestOptions = {
  /** In ms. A minute, unless it is said. */
  timeout?: number;
};
```

### Test {#test-type-type}

```ts
interface Test {
  (name: string, body: Body, options?: TestOptions): void;
  skip(name: string, body: Body, options?: TestOptions): void;
  /** While there is one of these, only these are played. */
  only(name: string, body: Body, options?: TestOptions): void;
}
```

### Expects {#expects}

```ts
interface Expects {
  readonly not: Expects;
  toBe(v: unknown): void;
  toEqual(v: unknown): void;
  /** Has all of this, whatever else it has. */
  toMatchObject(v: object): void;
  toBeTruthy(): void;
  toBeFalsy(): void;
  toBeGreaterThan(v: number): void;
  toBeLessThan(v: number): void;
  toBeCloseTo(v: number, by?: number): void;
  toContain(v: unknown): void;
  toMatch(v: RegExp): void;
  toHaveLength(v: number): void;
}
```
