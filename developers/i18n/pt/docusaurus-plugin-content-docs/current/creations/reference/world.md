---
description: 'Tudo o que o @zwosocial/world exporta, o ficheiro do mundo, e todas as peças do kit.'
title: 'Referência: @zwosocial/world'
---

<!-- Made by scripts/gen-reference.ts. Change it in the code, and run "bun run gen:reference". -->

# `@zwosocial/world`

Para [mundos 3D](../worlds/rules.mdx). As medidas são metros, segundos e graus, e `y` é para cima. Os testes estão [noutra página](testing.md).

## @zwosocial/world {#world-package}

Abre um mundo, e tudo o que há nele.

### open {#open}

Opens a world: the ground, the light, the things of the file and the person of this phone in it, who walks, runs and jumps
from the first picture. With `together`, friends are in the same one.

```ts
function open(file: unknown, how?: OpenHow): Promise<World>;
```

```ts
import { open } from '@zwosocial/world';
import ilha from './ilha.world.json';

const world = await open(ilha, { together: true });
world.on('take', 'moeda', (who) => who.say('+1'));
```

### closest {#closest}

The word of a list that is nearest to one that somebody wrote, if it is near at all.

```ts
function closest(word: string, of: Iterable<string>): string | undefined;
```

### COLORS {#colors}

The colours of the kit that have a name. `main` and `pop` are of the theme of the person.

```ts
const COLORS: readonly ["main", "pop", "clay", "sand", "sun", "coral", "rose", "plum", "night", "sea", "sky", "mint", "leaf", "olive", "wood", "stone", "bone", "snow", "ink"];
```

### GROUNDS {#grounds}

In the order of the numbers in `paint`.

```ts
const GROUNDS: readonly Ground[];
```

### MOST {#most}

The most there may be of each thing.

```ts
const MOST: {
  readonly things: 4000;
  readonly starts: 16;
  readonly tags: 8;
  readonly side: 400;
  readonly cells: 256;
  readonly gives: 8;
  readonly file: number;
};
```

### readWorld {#readworld}

Turns anything into a world that is safe to open, and a list of what was wrong in it. Give it the text of the file, and
each finding says its line; give it what `JSON.parse` or an `import` made of it, and it does not.

`known` are the pieces there are (`PIECES`). Without them, nothing is said about a piece that does not exist.

```ts
function readWorld(from: unknown, known?: Known, how?: ReadHow): {
  world: WorldFile;
  findings: Finding[];
};
```

### SKIES {#skies}

```ts
const SKIES: readonly SkyLook[];
```

### writeWorld {#writeworld}

The text of a world: small, readable, and the same letters for the same world, so that a change of one thing is a change of
one line. What is as it would be anyway is not written.

```ts
function writeWorld(world: WorldFile): string;
```

### anyLook {#anylook}

One at random. With the same luck it is the same one. `gender`: for whom, when it is known. It chooses what is thrown more often, and
nothing of what can be chosen.

```ts
function anyLook(next?: () => number, gender?: number): PersonLook;
```

### isLook {#islook}

Whether it is a look at all: what goes to an account, to a game or to another phone is this and nothing else.

```ts
const isLook: (v: unknown) => v is string;
```

### lookFor {#lookfor}

The look of somebody who has not chosen one: out of their id, so that it is always the same and nobody is the same as somebody else.

```ts
function lookFor(id: string): PersonLook;
```

### readLook {#readlook}

Reads what somebody else's app wrote. What is not there, or is not one of ours, is taken from `or`.

```ts
function readLook(text: unknown, or?: PersonLook): PersonLook;
```

### writeLook {#writelook}

```ts
function writeLook(look: PersonLook): string;
```

### PIECES {#pieces-type}

Every piece of the kit, by its name.

```ts
const PIECES: Readonly<Record<string, Piece>>;
```

### clay {#clay}

```ts
import type { Chosen, Made, Option, Piece, V3 } from '../piece.js';
import { Clay, type Lab, type Paint } from '../clay.js';
import { type Bunch } from '../seen/leaves.js';
export * from '../clay.js';
export type { Made, Option, Piece, V3 };
type Words = [pt: string, en: string];
type Rest = Omit<Piece, 'id' | 'group' | 'name' | 'make' | 'size' | 'words'> & {
  seed?: number;
  stands?: boolean;
};
/**
 * One piece of the kit. `form` heaps its shapes, and the heap knows whether it is near or far away.
 */
export declare function piece(group: Piece['group'], id: string, name: Words, words: string, size: V3, rest: Rest, form: (c: Clay, w: Chosen) => void): Piece;
export declare const number: (name: Words, min: number, max: number, start: number, step?: number) => Option;
export declare const yes: (name: Words, start: boolean) => Option;
export declare const oneOf: (name: Words, of: Record<string, Words>, start: string) => Option;
export declare const text: (name: Words, most: number, start: string) => Option;
/** Red dust climbs up whatever stands on the ground. */
export declare const dust: (color: Lab, high?: number, much?: number) => (p: V3) => Lab;
/** One colour below and another above. */
export declare const rise: (a: Lab, b: Lab, from: number, to: number) => (p: V3) => Lab;
export type Greens = [deep: Lab, mid: Lab, light: Lab];
export declare const greens: (c: Lab, turn?: number) => Greens;
/**
 * A head of leaves: a soft body that is dark inside, and cards all over it with bunches of leaves cut out of them,
 * so that its edge against the sky is of leaves and not of a ball.
 */
export declare function crown(c: Clay, at: V3, r: V3, green: Greens, { cards, size, sway, droop, body, bare, tint, of, lay }?: {
  cards?: number;
  size?: number;
  sway?: number;
  droop?: number;
  body?: number;
  bare?: number;
  tint?: number;
  of?: Bunch;
  lay?: number;
}): void;
/** Cards with grass cut out of them, that stand up where they are put: `places` are where, and how tall. */
export declare function turf(c: Clay, places: readonly (readonly [x: number, y: number, z: number, tall: number])[], green: Lab, sway?: number): void;
export declare const unit: (v: V3) => V3;
export declare const cross: (a: V3, b: V3) => V3;
export declare const add3: (a: V3, b: V3, k?: number) => V3;
/** Bark, wood and stone have a grain: a little lighter and darker in lines. */
export declare const grain: (color: Lab, across: (p: V3) => number, much?: number) => (p: V3) => Lab;
export type { Lab, Paint };
```

### Bot {#bot}

Somebody who is not a person, and does what the code says. One phone moves them, and everybody sees it.

```ts
interface Bot extends Person {
  /** Walks there, around what is in the way, and says when they arrived. */
  go(to: Where, how?: {
    run?: boolean;
    near?: number;
  }): Promise<boolean>;
  /** Goes after somebody, until something else is said. */
  follow(who: Person | Thing, how?: {
    run?: boolean;
    near?: number;
  }): void;
  /** Looks at somebody or something. `null` looks ahead. */
  face(at: Where | null): void;
  jump(): void;
  /**
   * The code has the stick itself, on the phone that moves them, in every step: `x` and `z` in the world, 1 is a run, and the jump
   * for as long as it is held. `null` gives it back.
   */
  steer(how: ((seconds: number) => {
    x: number;
    z: number;
    jump?: boolean;
  }) | null): void;
  stop(): void;
  wait(seconds: number): Promise<void>;
  /** When somebody comes this near, and when they press the button beside the bot. */
  on(event: 'near' | 'press', hear: (who: Person) => void): Stop;
  leave(): void;
}
```

### Button {#button}

```ts
interface Button {
  /** Something else is written on it, or it cannot be pressed now. */
  show(yes: boolean): void;
  words(words: Words): void;
  ready(yes: boolean): void;
  drop(): void;
}
```

### Camera {#camera}

```ts
interface Camera {
  /** Behind the person, turned by the thumb. As it is at the beginning. */
  follow(how?: {
    far?: number;
    high?: number;
    who?: Person;
  }): void;
  /** From the side, for games in a line. `from`: degrees around the world. */
  side(how?: {
    far?: number;
    high?: number;
    from?: number;
  }): void;
  /** From above. */
  above(how?: {
    far?: number;
    from?: number;
  }): void;
  /** Out of the eyes of the person. */
  first(): void;
  /** From one place, looking at something. */
  still(at: V3, to: Where): void;
  /** Goes through these places, looking at something or ahead, and then back to what it was. */
  path(places: readonly V3[], how?: {
    in?: number;
    to?: Where;
  }): Promise<void>;
  /** Turns to somewhere while it follows, for so many seconds. The thumb that turns it always wins. */
  look(to: Where, seconds?: number): void;
  /** A small jolt. Whoever asked for less movement does not get it. */
  shake(much?: number): void;
  /** Drops on the glass, 0 to 1, as near a great fall. Whoever asked for less movement does not get them. */
  wet(much: number): void;
}
```

### KitSound {#kitsound}

The sounds that the kit makes by itself, with no file.

```ts
type KitSound = 'coin' | 'bounce' | 'jump' | 'land' | 'splash' | 'door' | 'click' | 'win' | 'lose' | 'pop' | 'hit' | 'whoosh' | 'tick' | 'go' | 'check' | 'step';
```

### ModelHow {#modelhow}

```ts
type ModelHow = {
  /** Metres high. Without it, it is as big as it was made. */
  high?: number;
  /** What of it can be touched: all of it as it is, a box or an egg around it, or nothing. */
  touch?: 'all' | 'hull' | 'box' | 'none';
  /** The animation that goes on by itself, by name. */
  plays?: string;
  does?: Doings;
  /** As a body, in kilos. */
  kilos?: number;
};
```

### NewThing {#newthing}

Something to put in a world: a line of the world file, where only the piece and the place have to be said.

```ts
type NewThing = Omit<Partial<ThingFile>, 'at'> & {
  piece: string;
  at: Where;
};
```

### OpenHow {#openhow}

```ts
type OpenHow = {
  /** Friends play in the same world. The app asks the person first. */
  together?: boolean;
  /** Where it is drawn. Without one, it fills the page. */
  canvas?: HTMLCanvasElement;
  /** Pieces of the game, made with code. Their names begin with `my.`. */
  pieces?: readonly Piece[];
  /** Falls out of the world below this height. */
  below?: number;
  /** Nothing about people on the screen: no stick, no names, no points. For a world that is only looked at. */
  bare?: boolean;
  /** Hands catch the edge of what a jump just missed, and a friend who is up there can pull. */
  hands?: boolean;
  /**
   * A hard knock takes people off their feet, and they roll until they stop; and `dive` throws them ahead, flat. Whoever dives into
   * somebody takes them off their feet too, as the one who dives sees it. Bots are in the way as people are.
   */
  tumbles?: boolean;
  /** A button lets whoever plays turn the picture and hold the phone sideways, or stand it up again. The phone remembers it. */
  turns?: boolean;
  /** People who are drawn by the game, and move as everybody does. */
  cast?: Cast;
};
```

### Laid {#laid}

A world that was laid in this one.

```ts
interface Laid {
  readonly things: readonly Thing[];
  /** One of its things, by its name, its tag or its piece. */
  find(which: string): Thing | undefined;
  /** Takes all of it out of the world. Every phone runs this line too. */
  drop(): void;
}
```

### Person {#person}

Somebody who plays: a friend, you, or a `bot`.

```ts
interface Person {
  readonly id: string;
  /** Their first name. */
  readonly name: string;
  /** A colour of their own, the same on every phone. */
  readonly color: string;
  readonly isMe: boolean;
  readonly isBot: boolean;
  /** Their network fell. They may be back. */
  readonly away: boolean;
  /** Where their feet are. */
  readonly at: V3;
  /** Degrees, around `y`. 0 looks to +z, and 90 to +x. */
  readonly turn: number;
  readonly state: Doing;
  /** Out of the round: they watch until they are back. */
  readonly isOut: boolean;
  /** Which of the two teams they are in, when the rules of the game make teams. */
  readonly team: 0 | 1 | null;
  /** What they carry, and what they ride. */
  readonly holding: Thing | null;
  readonly riding: Thing | null;
  /** Something of theirs that everybody sees, like points. Without a value, 0. */
  get(name: string, other?: number): number;
  get(name: string, other: string): string;
  get(name: string, other: boolean): boolean;
  get<T extends Value>(name: string, other: T): T;
  set(name: string, value: Value | undefined): void;
  /** One more, or so many. */
  add(name: string, much?: number): void;
  /** Somewhere else, at once. */
  put(at: Where, turn?: number): void;
  /** Throws them, in metres a second: `[0, 12, 0]` is high. */
  push(by: V3): void;
  /** Throws themselves ahead, flat, and they get up again. Only where the world `tumbles`. */
  dive(): void;
  /** Off their feet for so many seconds at least, as after a hard knock. Only where the world `tumbles`. */
  tumble(seconds?: number): void;
  /** Takes them there through the air in so many seconds, `high` metres over what is higher: a wave, a bird, a big hand. */
  carry(to: Where, seconds?: number, high?: number): void;
  /** Words over their head, for everybody. */
  say(words: Words): void;
  /** Words on their screen, only for them. */
  tell(words: Words, seconds?: number): void;
  /** A move that everybody sees. */
  play(move: Move): void;
  mood(is: Mood): void;
  /** Takes something in their hands, and lets it go. */
  hold(thing: Which): void;
  drop(): void;
  /** Out of the round, and back in it. */
  out(): void;
  back(): void;
  /** Back to the last place that they reached. */
  again(): void;
  /** How many times as fast, how many times as high a jump, and how many times as big. 1 is anybody. */
  fast: number;
  high: number;
  size: number;
  look: PersonLook;
  /** A small picture of their face, as they made it, ready for an `<img>`. Empty in a test, where nothing is drawn. */
  portrait(): Promise<string>;
}
```

### Playing {#playing}

```ts
interface Playing {
  stop(): void;
  loud(much: number): void;
}
```

### Rounds {#rounds}

```ts
interface Rounds {
  readonly state: 'waiting' | 'counting' | 'playing' | 'over';
  /** How many rounds there were, this one included. */
  readonly number: number;
  /** Seconds that are left, when the round has an end. */
  readonly left: number;
  /** Who arrived, in their order. */
  readonly places: readonly Person[];
  /** All three are heard on one phone, and what they do is seen by all. `count`: the count begins, and nobody walks until it ends. */
  on(event: 'count' | 'start', hear: () => void): Stop;
  on(event: 'end', hear: (places: Person[]) => void): Stop;
  /** Puts everybody at the starts, side by side. */
  gather(): void;
  /** Somebody got to the end. `late`: seconds to put on their time, for what they did not do as they should. The places go by it. */
  arrive(who: Person, late?: number): void;
  /** Ends it now, with these places or with those there are. */
  end(places?: readonly Person[]): void;
  /** Another one, now. */
  again(): void;
}
```

### RoundsHow {#roundshow}

```ts
type RoundsHow = {
  /** People that it takes to begin. */
  least?: number;
  /** Seconds that are counted down. */
  count?: number;
  /** Seconds that it lasts. Without it, it ends when everybody arrived or is out. */
  lasts?: number;
  /** Seconds between one and the next. `null`: the next one waits for `again()`. */
  rest?: number | null;
  /** Who wins when nobody has to arrive: whoever has more of this value, or less of it. */
  by?: string;
  order?: 'more' | 'less';
  /** Whoever is out stays out when another round begins, until the script brings them `back()`: for a game of several rounds that fewer and fewer play. */
  keeps?: boolean;
};
```

### SoundHow {#soundhow}

```ts
type SoundHow = {
  /** Where it comes from: near it is loud, and far away it is not heard. */
  at?: Where;
  /** From how many metres away it can no longer be heard. */
  near?: number;
  loud?: number;
  /** Higher and quicker above 1, lower and slower below it. */
  pitch?: number;
  loop?: boolean;
  /** Only for them. */
  to?: Person;
};
```

### Stop {#stop}

How to stop hearing something.

```ts
type Stop = () => void;
```

### Thing {#thing}

Something in the world. The same object for as long as it is there, and what is changed in it is seen by everybody.

```ts
interface Thing {
  readonly id: string;
  /** What it is: `coin`, `my.casa`. */
  readonly piece: string;
  readonly name: string | undefined;
  readonly tags: readonly string[];
  /** Where it is now, also while it moves. */
  readonly at: V3;
  /** Degrees, around `y`. */
  readonly turn: number;
  /** It is there: not taken, not hidden, not fallen. */
  readonly there: boolean;
  /** Something that you keep about it, seen by everybody. */
  get<T extends Value = Value>(name: string): T | undefined;
  set(name: string, value: Value | undefined): void;
  /** Somewhere else, at once. */
  put(at: Where, turn?: number): void;
  /** There, in so many seconds. */
  go(to: Where, seconds?: number): void;
  hide(): void;
  show(): void;
  /** One of the kit, of the theme (`main`, `pop`), or `#RRGGBB`. */
  color(name: string): void;
  /** What it does from now on, as in the file: `door.does({ spin: { in: 4 } })`. `true` is the usual measures, and `false` takes one away. */
  does(what: {
    [K in keyof Doings]: Doings[K] | true;
  }): void;
  /** A knock, in metres a second, for what falls and rolls. */
  push(by: V3): void;
  /** Trembles for a moment. */
  shake(): void;
  /** Opens or closes a door by hand. */
  open(yes?: boolean): void;
  /** Takes it out of the world. */
  drop(): void;
}
```

### Value {#value}

What a game can keep and everybody can see: whatever JSON can say.

```ts
type Value = string | number | boolean | null | readonly Value[] | {
  readonly [key: string]: Value;
};
```

### Where {#where}

A place: three numbers, a thing, somebody, or the name of a thing.

```ts
type Where = V3 | Thing | Person | string;
```

### Which {#which}

Which things: by name, by tag, by piece (`tree.palm`), or one of them.

```ts
type Which = string | Thing;
```

### Words {#words}

Words: the same in every language, or one for each.

```ts
type Words = string | Both;
```

### World {#world}

```ts
interface World {
  /** The person of this phone. */
  readonly me: Person;
  /** Everybody who plays, you included. */
  readonly people: readonly Person[];
  readonly things: readonly Thing[];
  /** Seconds, on a clock that is the same for everybody. */
  readonly time: number;
  /** This phone is the one that decides what nobody does, like time. You seldom need it: `each` and `rounds` ask by themselves. */
  readonly isHost: boolean;
  /** The room, for whoever wants more of it. `null` alone. */
  readonly room: Room | null;
  /** What was wrong in the world file, and was put right. */
  readonly findings: readonly Finding[];
  /**
   * Hears what happens. What a person does is heard once, on their own phone, and what is changed there is seen by everybody.
   * Which things it is about can be said by name, by tag or by piece.
   *
   * @example world.on('take', 'moeda', (who) => who.say('+1'));
   */
  on<E extends keyof WorldEvents>(event: E, hear: WorldEvents[E]): Stop;
  on<E extends keyof WorldEvents>(event: E, which: Which, hear: WorldEvents[E]): Stop;
  /** Each picture, for whoever draws something of their own. `seconds`: since the last one. */
  on(event: 'frame', hear: (seconds: number) => void): Stop;
  /** Something of the world has another value. Heard on every phone. */
  on(event: 'value', name: string, hear: (value: Value | undefined) => void): Stop;
  /** Something of the world that everybody sees, and that is there for whoever comes later. Before the world begins, `set` says how it starts. */
  get(name: string, other?: number): number;
  get(name: string, other: string): string;
  get(name: string, other: boolean): boolean;
  get<T extends Value>(name: string, other: T): T;
  set(name: string, value: Value | undefined): void;
  /** One more of a value of the world, or so many. */
  add(name: string, much?: number): void;
  /** Puts something in the world as a part of it: every phone runs this line, right after `open` or after a `model`. */
  add(thing: NewThing): Thing;
  /** Puts something in the world for everybody: one phone says it, as in `each` or in what somebody does. */
  spawn(thing: NewThing): Thing;
  /**
   * Lays another world file in this one: its things, from `at` on and turned. Every phone runs this line, with the same number in
   * `slot` (0 to 31): what was laid there before goes away. `flip` lays it in a mirror. Its land and its sky are left out.
   */
  lay(file: unknown, how: {
    slot: number;
    at: V3;
    turn?: number;
    flip?: boolean;
  }): Laid;
  /** How high the water is now, or `null`. */
  water(): number | null;
  /** The water of the land goes to this height in so many seconds, for everybody. */
  water(high: number, seconds?: number): void;
  /** Writes down how the person of this phone goes from now on. `stop()` gives it as a text that can be kept. */
  record(): {
    stop(): string;
  };
  /** Somebody who is seen through goes as it was written down, from now on. Only on this phone, and in nobody's way. */
  ghost(run: string): Stop;
  /** A thing by its name, and all of those with a name, a tag or a piece. */
  find(which: string): Thing | undefined;
  all(which: string): Thing[];
  /** Every so many seconds, on one phone. */
  each(seconds: number, does: () => void): Stop;
  /** Once, so many seconds from now, on this phone. */
  after(seconds: number, does: () => void): Stop;
  wait(seconds: number): Promise<void>;
  rounds(how?: RoundsHow | Rules): Rounds;
  /** The first three on a podium where the game begins, with confetti, and everybody else behind them. */
  podium(places: readonly Person[], seconds?: number): void;
  bot(how: {
    id?: string;
    name?: string;
    at: Where;
    turn?: number;
    look?: Partial<PersonLook> | string;
    says?: Words; /** They are in the rounds as people are: they arrive, win, and begin again with the others. */
    plays?: boolean;
  }): Bot;
  /** Words on the screens of all, or of one: in the middle, big, for a moment. */
  title(words: Words, more?: {
    small?: Words;
    seconds?: number;
    to?: Person;
  }): void;
  message(words: Words, more?: {
    seconds?: number;
    to?: Person;
  }): void;
  /** Three, two, one. */
  count(from?: number): Promise<void>;
  /** A clock that goes down to this many seconds from now. `null` takes it away. */
  clock(seconds: number | null): void;
  /** Shows a value of the person, or of the world, in the corner. What things give is shown by itself. */
  points(name: string, how?: {
    words?: Words;
    of?: number;
    icon?: string;
    show?: boolean;
  }): void;
  /** An arrow at the edge of the screen to what is far away, for everybody or for one. `null` takes it away. */
  arrow(at: Where | null, words?: Words, how?: {
    to?: Person;
  }): void;
  /** The list of everybody by a value. `null` takes it away. */
  places(by: string | null, order?: 'more' | 'less'): void;
  /** Plays a sound of the kit, or a file of the game. */
  sound(name: KitSound | (string & {}), how?: SoundHow): Playing;
  /** Goes round and round, under everything. `null` stops it. */
  music(file: string | null, how?: {
    loud?: number;
  }): void;
  /**
   * Where a game that makes its own sounds puts them: `null` until the first touch, which is when a phone lets a page sound. The
   * kit wakes it, and hushes it in a pause.
   */
  readonly audio: {
    context: AudioContext;
    out: AudioNode;
  } | null;
  /** A burst of something. */
  puff(kind: Puff, at: Where, how?: {
    color?: string;
    much?: number;
    way?: V3;
  }): void;
  /** One more button for the thumb, up to three. */
  button(how: {
    words: Words;
    icon?: string;
    key?: string;
    wait?: number;
  }, press: (who: Person) => void): Button;
  /** Phrases that people can say here. Six fit: the ones of the kit take the places that are left. */
  phrases(all: readonly Words[]): void;
  /** A model of the game, `casa.glb`, as a piece: from then on it is `my.casa`, and what is that in the world file appears. */
  model(file: string, how?: ModelHow): Promise<Piece>;
  /** Another hour of the day, for everybody. */
  sky(sky: Partial<Sky>): void;
  /** How high the ground is at a place, and what it is made of. */
  height(x: number, z: number): number;
  ground(x: number, z: number): Ground | null;
  readonly camera: Camera;
  /** three.js itself, for whoever knows it. `null` in a test, where nothing is drawn. */
  readonly scene: Scene;
  readonly camera3: PerspectiveCamera;
  readonly renderer: WebGLRenderer | null;
  /** Gives everything back. */
  close(): void;
}
```

### WorldEvents {#worldevents}

What is heard, and what is told. `who` is the person of this phone, but in `leave`.

```ts
interface WorldEvents {
  /** Somebody is here, you included. */
  join: (who: Person) => void;
  /** Somebody left for good. Heard on one phone. */
  leave: (who: Person) => void;
  /** They touched it, or stepped on it. */
  touch: (who: Person, thing: Thing) => void;
  /** They went into a place, and out of it. */
  enter: (who: Person, thing: Thing) => void;
  exit: (who: Person, thing: Thing) => void;
  /** They took it. */
  take: (who: Person, thing: Thing) => void;
  /** They pressed the button beside it, or stepped on it if it is a button. */
  press: (who: Person, thing: Thing) => void;
  /** They got to the end. */
  finish: (who: Person, thing: Thing) => void;
  /** They reached a place to come back to. */
  check: (who: Person, thing: Thing) => void;
  /** They pulled a friend up, who was hanging from an edge. Only with `hands`. */
  help: (who: Person, friend: Person) => void;
  /** They dived into somebody, who goes over. Only where the world `tumbles`. */
  bump: (who: Person, other: Person) => void;
  /** They came down on it. */
  land: (who: Person, thing: Thing | null) => void;
  /** They are out of the round, or back in it, or back at the last place. */
  out: (who: Person) => void;
  back: (who: Person) => void;
  /** They said one of the phrases. */
  say: (who: Person, words: string) => void;
}
```

### Does {#does}

```ts
type Does = {
  move?: {
    by: V3;
    in: number;
    wait?: number;
    ease?: 'soft' | 'even' | 'snap';
    way?: 'back' | 'loop' | 'once';
    late?: number;
  };
  spin?: {
    in: number;
    around?: 'x' | 'y' | 'z';
    late?: number;
  };
  swing?: {
    angle: number;
    in: number;
    around?: 'x' | 'z';
    late?: number;
  };
  blink?: {
    on: number;
    off: number;
    late?: number;
  };
  crumble?: {
    after: number;
    back: number;
  };
  bounce?: {
    high: number;
  };
  push?: {
    by: V3;
  };
  slip?: {
    much: number;
  };
  take?: {
    gives?: Record<string, number>;
    back?: number;
  };
  check?: {
    n: number;
  };
  hurt?: {
    how?: 'back' | 'out';
    push?: number;
  };
  finish?: Record<string, never>;
  send?: {
    to: string;
  };
  opens?: {
    by: V3;
    when: 'near' | 'button' | Record<string, number>;
    button?: string;
    stays?: number;
  };
  button?: {
    for?: string;
  };
  says?: {
    text: Both;
    near?: number;
  };
  sits?: Record<string, never>;
  rides?: {
    speed: number;
    seats: number;
    kind: 'car' | 'boat' | 'kite';
  };
  climbs?: Record<string, never>;
  swims?: Record<string, never>;
  sound?: {
    file: string;
    near?: number;
  };
};
```

### Doings {#doings}

What a thing does, over what its piece does by itself. `false` takes that away: a coin that nobody can take.

```ts
type Doings = {
  [K in keyof Does]?: Does[K] | false;
};
```

### Finding {#finding}

Something that is wrong in a file, or could be better: the same as the checks of the server say of a package.

```ts
type Finding = {
  rule: string;
  /** What is an `error` was left out or put right, and the world is not what was written. */
  level: 'error' | 'warning' | 'hint';
  /** Where in the file: `things[3].does.move.in`. Empty when it is about all of it. */
  path: string;
  /** From 1 on. 0 when what was read was not text. */
  line: number;
  message: Both;
  fix: Both;
};
```

### Ground {#ground}

The world file. Nothing here draws: the game, the editor and `zwo check` use the same.

```ts
type Ground = 'grass' | 'dry' | 'sand' | 'red' | 'earth' | 'stone' | 'path' | 'snow' | 'mud' | 'moss' | 'flowers' | 'tiles';
```

### Land {#land}

```ts
type Land = {
  side: number;
  cells: number;
  /** Metres, row by row from north to south. (cells + 1)² of them. */
  heights: Float32Array;
  paint: Uint8Array;
  water: number | null;
  beyond: 'sea' | 'sand' | 'hills' | 'nothing';
};
```

### Rules {#rules}

How it is played, with no code: who wins, rounds, lives, teams. `world.rounds` takes the same.

```ts
type Rules = {
  wins?: {
    who: 'first' | 'most' | 'fewest' | 'last' | 'longest' | 'nobody';
    of?: string;
  };
  round?: {
    lasts?: number;
    count?: number;
    least?: number;
    rest?: number;
  };
  lives?: {
    n: number;
  };
  back?: {
    to: 'check' | 'start';
  };
  water?: {
    is: 'swim' | 'fall';
  };
  teams?: {
    colors: readonly [string, string];
  };
  podium?: Record<string, never> | false;
};
```

### RulesInFull {#rulesinfull}

The same with nothing left to guess.

```ts
type RulesInFull = {
  wins: {
    who: NonNullable<Rules['wins']>['who'];
    of?: string;
  };
  round: {
    lasts: number;
    count: number;
    least: number;
    rest: number;
  };
  /** Null: nobody goes out for falling. */
  lives: number | null;
  back: 'check' | 'start';
  /** Who gets into the water swims there, or fell. */
  water: 'swim' | 'fall';
  teams: readonly [string, string] | null;
  podium: boolean;
};
```

### Sky {#sky}

```ts
type Sky = {
  look: SkyLook;
  clouds: number;
  haze: number;
  wind: number;
};
```

### SkyLook {#skylook}

```ts
type SkyLook = 'theme' | 'morning' | 'noon' | 'sunset' | 'night' | 'storm' | 'dream';
```

### ThingInFile {#thinginfile}

```ts
type Thing = {
  id: string;
  piece: string;
  at: V3;
  turn?: number;
  tilt?: [x: number, z: number];
  size?: number | V3;
  color?: string;
  name?: string;
  tags?: readonly string[];
  with?: Chosen;
  does?: Doings;
  /** False: it falls, rolls and is pushed. */
  still?: boolean;
  /** Seen, and not touched. */
  ghost?: boolean;
  /** Those with the same one are chosen and moved together in the editor. A game does not look at it. */
  group?: string;
  /** Only seen in the editor: where the piece before ends, how far a jump goes. In the game it is not there. */
  guide?: boolean;
  /** The editor leaves it where it is until it is let go. A game does not look at it. */
  locked?: boolean;
};
```

### WorldFile {#worldfile}

```ts
type WorldFile = {
  name: string;
  land: Land | null;
  sky: Sky;
  starts: readonly {
    at: V3;
    turn: number;
  }[];
  rules?: Rules;
  /** What people read for what is counted here, by its name in `take.gives`: `{ "luzes": { "pt": "luzes", "en": "lanterns" } }`. */
  words?: Readonly<Record<string, Both>>;
  things: readonly Thing[];
};
```

### PersonLook {#personlook}

What a person looks like, as a short text that travels with them: `1.s2h3k1f0t2b1o0w0.5B3DF5.FFB90F`.
One letter for each choice and a number of its list, and then their two colours. What an
app does not know yet is drawn as it would be without it, so a new hat breaks no old game,
and is written back as it came, so an old app takes nothing away from a newer one.

```ts
type PersonLook = {
  /** 0 to 7, from the darkest to the palest. */
  skin: number;
  hair: number;
  hairColor: number;
  face: number;
  top: number;
  bottom: number;
  shoes: number;
  /** Something on the head: 0 is nothing. */
  wear: number;
  /** These came later, and whoever has none of them says nothing of them: 0 is none, and for the build the first one. */
  glasses?: number;
  beard?: number;
  earrings?: number;
  build?: number;
  /** What they said that they are: 1 a man, 2 a woman, and 3 that they would rather not say. Nothing while nobody asked. */
  gender?: number;
  /** On the back of a football shirt, 0 to 99. */
  number?: number;
  /** `#RRGGBB` of the top, and of the rest. */
  main: string;
  other: string;
  /**
   * What a newer app wrote and this one does not know, by its letter: the number, and what is there in its place when the
   * letter is known and only the number is not. Whoever chooses something else for that letter says so with `withChoice`.
   */
  newer?: {
    readonly [letter: string]: {
      is: number;
      as?: number;
    };
  };
};
```

### Both {#both}

A piece of the kit: what it looks like, and what of it can be touched. It is made
of numbers, so it knows nothing of the world it is in, and the same function serves
the game, the editor and the pictures of the catalogue.

```ts
type Both = {
  pt: string;
  en: string;
};
```

### Chosen {#chosen}

```ts
type Chosen = Readonly<Record<string, number | string | boolean>>;
```

### Made {#made}

```ts
type Made = {
  parts: Part[];
  solid: Solid[];
  /** Lamps that light what is around them: the nearest few to the person are real, and the others are painted. */
  lamps?: {
    at: V3;
    color: string;
    reach: number;
  }[];
  /** Where things happen in it: where one sits, holds it, comes out of the door, where the smoke comes from. */
  spots?: Record<string, {
    at: V3;
    turn?: number;
  }>;
};
```

### Option {#option}

Something of a piece that whoever builds may choose.

```ts
type Option = {
  kind: 'number';
  name: Both;
  min: number;
  max: number;
  start: number;
  step?: number;
} | {
  kind: 'one';
  name: Both;
  of: readonly {
    id: string;
    name: Both;
  }[];
  start: string;
} | {
  kind: 'yes';
  name: Both;
  start: boolean;
} | {
  kind: 'text';
  name: Both;
  most: number;
  start: string;
};
```

### Part {#part}

A shape has `position`, `normal`, an index and two more attributes of four bytes for each point:

- `color`: red, green and blue as on a screen (sRGB), and how much of the light of the sky gets there (255 is all of it).
- `more`: how much of the colour of the thing goes over it; how much the wind moves it; how much it shines (on a leaf: how much
  it is many leaves, and not one); and the light it gives, where 1 to 127 is always and 128 to 255 is only when it is dark, as a window does.

`clay.ts` makes all of it out of round shapes. A geometry of three.js without `more` is taken too, with what it has: `color`,
`tint` (0 to 1) and `sway` (0 to 1).

```ts
type Part = {
  shape: BufferGeometry;
  surface: Surface;
  /** It turns by itself around a place of the piece, one turn in so many seconds: the blades of a fan, the light in a portal. */
  turns?: {
    around: 'x' | 'y' | 'z';
    in: number;
    at: V3;
  };
};
```

### Piece {#piece}

```ts
type Piece = {
  /** `tree.baobab`: what it is, and which one. Never changes: worlds are written with it. */
  id: string;
  group: Group;
  name: Both;
  /** What somebody would write to find it, in both languages. */
  words?: string;
  /** Wide, high and deep, as it comes. */
  size: V3;
  /** The lowest and the highest corner of what is seen of it, from the place that it is held by (`at`), as it comes. */
  readonly box?: readonly [V3, V3];
  /** The colour of the thing when nobody chose one. */
  color?: string;
  options?: Record<string, Option>;
  /** What it does from the beginning, in the words of `Does`: a coin is taken, a spring throws. */
  does?: Record<string, unknown>;
  /** As a body: how heavy it is, in kilos, and how much it bounces and slides, 0 to 1. Only for what can be moved. */
  body?: {
    kilos: number;
    bounce?: number;
    slide?: number;
  };
  /** It came from a file (`model.ts`): this is what is seen of it, and what moves in it by itself. `make` only says what can be touched. */
  model?: {
    scene: Object3D;
    plays: AnimationClip | null;
  };
  /** Makes it. Called once for each set of options, and then drawn as many times as it is wanted. `detail`: 0 for far away, 1 for near. */
  make(chosen: Chosen, detail: 0 | 1): Made;
};
```

### Solid {#solid}

What can be touched, in the measures of the piece. `at` is the middle of a box and of a ball, and the middle of the bottom of a
post and of a cone, which stand up from there. How `round` a box is says how it is drawn: whoever moves is round already, and
goes smoothly along any of them.

```ts
type Solid = {
  kind: 'box';
  half: V3;
  at?: V3;
  turn?: number;
  tilt?: [x: number, z: number];
  round?: number;
} | {
  kind: 'ball';
  r: number;
  at?: V3;
} | {
  kind: 'post';
  r: number;
  high: number;
  at?: V3;
  tilt?: [x: number, z: number];
} | {
  kind: 'cone';
  r: number;
  high: number;
  at?: V3;
}
/** Points of a shape with no hollows. */
 | {
  kind: 'hull';
  points: Float32Array;
}
/** Any shape at all. It costs more, and only for what never moves. */
 | {
  kind: 'mesh';
  points: Float32Array;
  corners: Uint32Array;
};
```

### Surface {#surface}

How a surface answers to the light. The colour is in the points of the shape, and so is
how much of the colour of the thing goes over it, so that a house can have walls of any
colour and a door of its own.

```ts
type Surface = 
/** Walls, wood, stone, skin, plastic: nearly everything. */
'body'
/** Leaves and cloth: light goes through, and the wind moves it. */
 | 'leaf' | 'glass' | 'metal'
/** Gives light of its own: a lamp, a window at night, a coin. */
 | 'glow'
/** Water that comes down a cliff, its mist, and light in the air: see `falling`, `mist` and `bow` in `clay.ts`. */
 | 'falls';
```

### V3 {#v3}

```ts
type V3 = [x: number, y: number, z: number];
```

### Bones {#bones}

How the body of a person is made, in metres, standing with the arms down: where its bones are.

```ts
type Bones = {
  root: number;
  spine: number;
  chest: number;
  neck: number;
  head: number;
  shoulderX: number;
  shoulderY: number;
  upper: number;
  fore: number;
  hipX: number;
  hipY: number;
  thigh: number;
  shin: number;
  ankle: number;
  toeZ: number;
};
```

### Cast {#cast}

People of a game who are not drawn as the kit draws them. They move as everybody does, with bones of their own measure, and are
seen in the light of the world.

```ts
type Cast = {
  bones: Bones;
  /** Added to every pose, in its own names (`moves.ts`): arms further out for whoever is wide, `{ lar: 0.4, rar: 0.4 }`. */
  pose?: Readonly<Record<string, number>>;
  /** How long a stride is. 1 is that of the kit: short legs take shorter ones, and more of them. */
  stride?: number;
  /**
   * What somebody who looks like that is made of, in four sizes: near, far, further and smallest. Each has `position`, `normal` (4,
   * normalized), `color` (4, normalized; the last one is how open it lies), `more` (4: what it is, and three numbers for `paint`),
   * `bone` (4), `weigh` (4, normalized) and `uv`, of the same types in all of them. They are taken, and disposed of.
   */
  shapes(look: PersonLook): readonly [BufferGeometry, BufferGeometry, BufferGeometry, BufferGeometry];
  /** The most points and corners that each of the four may have. */
  room: readonly (readonly [points: number, corners: number])[];
  /** Up to eight rows of four numbers for each person, which `paint` reads with `MINE(0)` to `MINE(7)`. Colours in linear light. */
  rows?(look: PersonLook): readonly (readonly [number, number, number, number])[];
  uniforms?: Record<string, {
    value: unknown;
  }>;
  /**
   * GLSL with `void paint(vec4 more, vec2 uv, vec3 rest, float far, inout vec3 c, inout vec3 n, inout float open, inout float gloss,
   * inout float soft, inout float skin)`: what colour a point is and how light falls on it. `rest` is where it is on the body that
   * stands still. `EYES`, `BROWS` and `MOUTH` are the face as it is now: how open each eye is and where it looks; how high the brows
   * are and how they lean; and the mouth, open, wide, and up at its ends.
   */
  paint: string;
};
```

### Doing {#doing}

```ts
type Doing = 'stand' | 'walk' | 'run' | 'jump' | 'fall' | 'swim' | 'climb' | 'sit' | 'ride' | 'out' | 'hang' | 'dive' | 'tumble';
```

### Mood {#mood}

```ts
type Mood = 'calm' | 'happy' | 'shout' | 'sad' | 'wow';
```

### Move {#move}

```ts
type Move = 'wave' | 'cheer' | 'dance' | 'clap' | 'point' | 'laugh' | 'cry' | 'bow' | 'sleep' | 'throw' | 'kick' | 'push';
```

### Puff {#puff}

```ts
type Puff = 'dust' | 'splash' | 'sparkle' | 'confetti' | 'smoke' | 'leaves' | 'ring' | 'hit' | 'petals' | 'bubbles' | 'birds' | 'wind';
```

### De que são feitos {#world-inside}

Aparecem nos tipos de cima, e não se exportam.

#### Bunch {#bunch}

```ts
type Bunch = (typeof BUNCHES)[number];
```

#### BUNCHES {#bunches}

The bunches of leaves that are painted once, and then grow on everything.

```ts
const BUNCHES: readonly ["round", "long", "fine", "needle", "petal", "fern", "drop", "grass"];
```

#### Clay {#clay-type}

```ts
class Clay {
  /** 1 for near, 0 for far away. */
  readonly detail: 0 | 1;
  /** Whether it stands on something that keeps the light away from below. */
  private readonly stands;
  private readonly heap;
  readonly solid: Solid[];
  readonly lamps: NonNullable<Made['lamps']>;
  readonly spots: NonNullable<Made['spots']>;
  private turns;
  /** Luck of its own, the same each time that it is made. */
  readonly luck: () => number;
  constructor(
  /** 1 for near, 0 for far away. */
  detail: 0 | 1, seed?: number, 
  /** Whether it stands on something that keeps the light away from below. */
  stands?: boolean);
  /**
   * As many as this when it is near, and fewer when it is far. What goes round keeps two thirds of its sides at least: with half
   * of them a coin is seen to have corners where the one shape takes the place of the other.
   */
  n(near: number, far?: number): number;
  /** A number between two, by luck. */
  between(a: number, b: number): number;
  add(shape: Shape, paint: Paint | Lab, on?: Surface): this;
  /** What is heaped in `make` turns by itself around a place. */
  turning(turns: Turns, make: () => void): this;
  box(size: V3, at: V3, more?: {
    turn?: number;
    tilt?: [x: number, z: number];
    round?: number;
  }): this;
  post(r: number, high: number, at?: V3, tilt?: [x: number, z: number]): this;
  ball(r: number, at: V3): this;
  /** A shape with no hollows. */
  hull(shape: Shape): this;
  /** Any shape. Only for what never moves. */
  mesh(shape: Shape): this;
  /** What the graphics card wants. */
  done(): Made;
}
```

#### Greens {#greens}

```ts
type Greens = [deep: Lab, mid: Lab, light: Lab];
```

#### Group {#group}

```ts
type Group = 'nature' | 'land' | 'houses' | 'street' | 'play' | 'things' | 'light' | 'water' | 'rides';
```

#### Lab {#lab}

Colours are worked out in OKLab, where the same step looks the same in every hue, so one set
of numbers dresses any theme.

```ts
type Lab = [L: number, a: number, b: number];
```

#### Paint {#paint}

```ts
type Paint = {
  color: Lab | ((p: V3, n: V3) => Lab);
  /** Lighter or darker, by where it is: 1 is as it is. */
  shade?: (p: V3, n: V3) => number;
  /** How much of the colour of the thing goes over it. */
  tint?: number | ((p: V3) => number);
  sway?: number | ((p: V3) => number);
  shine?: number;
  /** Light of its own, 0 to 1, or only when it is dark. */
  glow?: number;
  dusk?: number;
  /** How much of the sky it sees, when that is known already; and then it hides nothing from the others. */
  open?: number | ((p: V3, n: V3) => number);
};
```

#### Rest {#rest}

```ts
type Rest = Omit<Piece, 'id' | 'group' | 'name' | 'make' | 'size' | 'words'> & {
  seed?: number;
  stands?: boolean;
};
```

#### Shape {#shape}

A shape: points, and the corners of its triangles.

```ts
class Shape {
  p: number[];
  i: number[];
  /** Normals, for the few shapes that do not take them from their faces. */
  n: number[] | null;
  /** Four for each point, for cards that a bunch of leaves is cut out of: where on the card, which bunch, and 1. */
  cut: number[] | null;
  constructor(p: number[], i: number[], 
  /** Normals, for the few shapes that do not take them from their faces. */
  n?: number[] | null, 
  /** Four for each point, for cards that a bunch of leaves is cut out of: where on the card, which bunch, and 1. */
  cut?: number[] | null);
  get count(): number;
  /** Moves every point. */
  each(f: (x: number, y: number, z: number, i: number) => readonly [number, number, number]): this;
  at(x: number, y: number, z: number): this;
  size(x: number, y?: number, z?: number): this;
  private spin;
  /** Around `y`, as everywhere: from +z towards +x. */
  turn(deg: number): this;
  /** Around `x`: what is above goes towards +z. */
  tip(deg: number): this;
  /** Around `z`: what is above goes towards -x. */
  lean(deg: number): this;
  /** So that what pointed up points from one place to another, and begins there. */
  from(a: V3, b: V3): this;
  /** Not quite as the machine made it: every point is moved by soft noise. */
  rough(much: number, wide?: number, seed?: number): this;
  flip(): this;
  copy(): Shape;
  with(...more: Shape[]): this;
  /** Which way each point looks: as the faces around it do, the wide ones more, so that the lip of a flat thing is round and its face is flat. */
  normals(): Float32Array;
}
```

#### Turns {#turns}

```ts
type Turns = NonNullable<Part['turns']>;
```

#### Words {#words-type}

```ts
type Words = [pt: string, en: string];
```

## @zwosocial/world/format {#world-format}

O ficheiro do mundo sozinho, sem desenhar nada: para ler um, escrever um ou procurar o que está mal, num script teu.

### inFull {#infull}

What is meant by the rules of a file: the editor shows this, and the game plays it. `sea`: whether the land has water.

```ts
function inFull({ wins, round, lives, back, water, teams, podium }: Rules, sea?: boolean): RulesInFull;
```

### readDoings {#readdoings}

What a script says that a thing does while the game runs, or another phone: read as the file is. `now` is what it does
already, for whoever only says what is another measure of it.

```ts
function readDoings(v: unknown, now?: Does): {
  does: Doings;
  findings: Finding[];
};
```

### readRulesOf {#readrulesof}

The rules that a script gives: read as those of a file are.

```ts
function readRulesOf(v: unknown, gives: ReadonlySet<string>, ends: boolean): {
  rules?: Rules;
  findings: Finding[];
};
```

### hasSea {#hassea}

Whether there is a sea around or in this land.

```ts
const hasSea: (land: Pick<Land, "water"> | null | undefined) => boolean;
```

### DOINGS {#doings-type}

```ts
const DOINGS: readonly Doing[];
```

### isColor {#iscolor}

A colour of the kit, or `#RRGGBB`.

```ts
const isColor: (v: unknown) => v is string;
```

### RULE_NAMES {#rule_names}

```ts
const RULE_NAMES: readonly (keyof Rules)[];
```

### ReadHow {#readhow}

```ts
type ReadHow = {
  /**
   * The scripts of the game, one after the other. With them it is said when nothing gives what a rule counts, in the world or in
   * the code. Without them it is not known, and nothing is said.
   */
  code?: string;
  /** The world is about to be played: what is only of use to whoever makes it is not looked at. */
  plays?: boolean;
};
```

### Known {#known}

What has to be known of the pieces to look at a file.

```ts
type Known = Readonly<Record<string, {
  options?: Readonly<Record<string, Option>>;
  does?: unknown;
}>>;
```

### De que são feitos {#world-format-inside}

Aparecem nos tipos de cima, e não se exportam.

#### Doing {#doing-type}

```ts
type Doing = keyof Does;
```

## As peças {#pieces}

As 118 peças do kit. O nome é o que se escreve em `piece`, no ficheiro do mundo e em `world.spawn`. As medidas são largura, altura e fundo, em metros.

### Percurso {#pieces-play}

| `piece` | | Medidas | Já faz | Em `with` |
|---|---|---|---|---|
| `pad.round` | Plataforma redonda | 2.7 × 0.42 × 2.7 |  |  |
| `pad.square` | Plataforma quadrada | 2.6 × 0.42 × 2.6 |  |  |
| `pad.long` | Plataforma comprida | 5 × 0.42 × 1.7 |  |  |
| `pad.cloud` | Nuvem | 3.5 × 1.05 × 2.2 |  |  |
| `pad.leaf` | Folha | 2.85 × 0.45 × 3.5 |  |  |
| `pad.spring` | Mola | 1.9 × 0.86 × 1.9 | `bounce` |  |
| `bar.spin` | Barra que roda | 6.7 × 0.95 × 1.1 | `spin` | `long` |
| `hammer` | Martelo | 1.25 × 4.75 × 2.2 | `swing` |  |
| `swing` | Baloiço | 3 × 4.35 × 1.75 | `swing` | `high` |
| `gust` | Rajada | 4 × 3.2 × 4 | `push` |  |
| `roller` | Rolo | 5.2 × 1.5 × 1.5 | `spin` |  |
| `wheel.big` | Roda grande | 7.45 × 6.5 × 2.3 | `spin` |  |
| `gate.check` | Porta de passagem | 4 × 2.9 × 0.85 | `check` |  |
| `gate.finish` | Meta | 6.6 × 4.6 × 0.65 | `finish` |  |
| `flag` | Bandeira | 1.85 × 3.65 × 0.6 |  |  |
| `door.slide` | Porta de correr | 2.4 × 2.7 × 0.5 | `opens` |  |
| `button.floor` | Botão no chão | 1.3 × 0.24 × 1.3 | `button` |  |
| `portal` | Portal | 2.85 × 3.05 × 0.6 | `send` |  |
| `fan` | Ventoinha | 2.4 × 0.9 × 2.4 | `push` |  |
| `ladder` | Escada de mão | 0.95 × 4.2 × 0.2 | `climbs` | `high` |
| `rope.climb` | Corda de trepar | 0.2 × 5.05 × 0.2 | `climbs` | `high` |
| `slide` | Escorrega | 1.5 × 3.6 × 5.4 | `slip` |  |
| `seesaw` | Balancé | 5.55 × 1.1 × 1.05 |  |  |
| `belt` | Tapete rolante | 1.9 × 0.42 × 4.4 | `push` |  |
| `ring` | Arco | 2.9 × 2.9 × 0.35 |  |  |
| `cannon` | Canhão | 1.95 × 2.35 × 2.7 | `bounce` |  |
| `net` | Rede | 4.2 × 1.1 × 4.2 | `bounce` |  |

### Natureza {#pieces-nature}

| `piece` | | Medidas | Já faz | Em `with` |
|---|---|---|---|---|
| `tree.baobab` | Imbondeiro | 9.1 × 8.25 × 8.85 |  |  |
| `tree.palm` | Coqueiro | 4.3 × 7.7 × 4.2 |  |  |
| `tree.acacia` | Acácia | 7.4 × 5.6 × 7.4 |  |  |
| `tree.mango` | Mangueira | 6.4 × 6.6 × 6.4 |  |  |
| `tree.round` | Árvore redonda | 4.5 × 5.6 × 4.2 |  |  |
| `tree.pine` | Pinheiro | 3.95 × 6.7 × 4.35 |  |  |
| `bush.round` | Arbusto | 2.4 × 1.55 × 1.95 |  |  |
| `bush.flower` | Buganvília | 2.4 × 1.75 × 1.95 |  |  |
| `plant.welwitschia` | Welwitschia | 2.75 × 0.35 × 2.55 |  |  |
| `plant.agave` | Agave | 1.25 × 1.05 × 1.3 |  |  |
| `plant.reed` | Caniço | 1.35 × 1.95 × 1.3 |  |  |
| `flower.tall` | Flor alta | 0.75 × 1.75 × 0.75 |  |  |
| `grass.tall` | Capim alto | 1.65 × 1.35 × 1.35 |  |  |
| `mushroom.big` | Cogumelo gigante | 3 × 2.5 × 3 | `bounce` |  |
| `lily.giant` | Nenúfar gigante | 2.8 × 0.25 × 2.8 |  |  |
| `log` | Tronco caído | 3.55 × 1.3 × 1.25 |  |  |
| `log.roll` | Tronco que roda | 5.3 × 1.75 × 1.75 | `spin` |  |
| `stump` | Cepo | 1.15 × 0.62 × 1.15 | `sits` |  |

### Terra {#pieces-land}

| `piece` | | Medidas | Já faz | Em `with` |
|---|---|---|---|---|
| `rock.round` | Pedra redonda | 2.15 × 1.35 × 1.5 |  |  |
| `rock.flat` | Laje | 2.45 × 0.6 × 1.95 |  |  |
| `rock.tall` | Pedra alta | 2.35 × 4.35 × 1.6 |  |  |
| `rock.arch` | Arco de pedra | 7.5 × 4.6 × 2.75 |  |  |
| `island.small` | Ilha pequena | 3.75 × 3.55 × 3.75 |  | `ground`: `grass`, `sand`, `snow`, `red` |
| `island.wide` | Ilha larga | 9.8 × 5.85 × 9.4 |  | `ground`: `grass`, `sand`, `snow`, `red` |
| `island.long` | Ilha comprida | 10.4 × 4.4 × 4.2 |  | `ground`: `grass`, `sand`, `snow`, `red` |
| `steps.stone` | Degraus de pedra | 3 × 1.6 × 3.3 |  | `many` |
| `bridge.wood` | Ponte de madeira | 2.3 × 1.75 × 6.4 |  | `long` |
| `bridge.rope` | Ponte de corda | 1.9 × 2.3 × 8.25 |  | `long` |
| `ramp.earth` | Rampa de terra | 3.4 × 1.5 × 4.6 |  |  |
| `waterfall` | Cascata | 6.35 × 5.3 × 4.3 |  | `mist` |

### Casas {#pieces-houses}

| `piece` | | Medidas | Já faz | Em `with` |
|---|---|---|---|---|
| `house.small` | Casa pequena | 5.8 × 4.6 × 5.1 |  | `doors`: `sea`, `leaf`, `coral`, `wood` |
| `house.tall` | Casa alta | 4.7 × 7.25 × 5.6 |  | `doors`: `sea`, `leaf`, `coral`, `wood` |
| `house.round` | Cubata | 5.4 × 4.8 × 5.4 |  |  |
| `kiosk` | Quiosque | 3.7 × 3.6 × 3.25 |  |  |
| `stall` | Banca de mercado | 3 × 2.5 × 2.15 |  |  |
| `tower` | Torre | 4.2 × 9.4 × 4.75 |  | `flag` |
| `lighthouse` | Farol | 3.4 × 12.4 × 3.85 |  |  |
| `wall.low` | Muro baixo | 3 × 0.8 × 0.5 | `sits` |  |
| `wall.long` | Muro comprido | 6 × 2.1 × 0.5 |  |  |
| `wall.arch` | Muro com arco | 4.9 × 3.5 × 1.4 |  |  |
| `fence.wood` | Cerca de madeira | 3 × 1.05 × 0.1 |  |  |
| `gate.wood` | Portão | 3.1 × 2.65 × 0.35 |  |  |
| `tent` | Tenda | 3.05 × 2.1 × 5.25 |  |  |
| `roof.straw` | Alpendre de palha | 5.6 × 4.1 × 5.6 |  |  |

### Rua {#pieces-street}

| `piece` | | Medidas | Já faz | Em `with` |
|---|---|---|---|---|
| `lamp.street` | Candeeiro de rua | 1.5 × 4.2 × 0.5 |  |  |
| `bench` | Banco | 2 × 0.95 × 0.75 | `sits` |  |
| `sign` | Tabuleta | 1.7 × 2.2 × 0.3 |  | `text`; `arrow`: `none`, `left`, `right` |
| `post.wires` | Poste de luz | 1.65 × 6.3 × 0.7 |  | `wires` |
| `umbrella.sun` | Guarda-sol | 2.7 × 2.6 × 2.7 |  |  |
| `table` | Mesa | 1.7 × 0.78 × 1.7 |  |  |
| `chair` | Cadeira | 0.6 × 0.95 × 0.62 | `sits` |  |
| `drum` | Batuque | 0.75 × 1.1 × 0.75 |  |  |
| `speaker` | Coluna de som | 1.25 × 1.85 × 0.85 |  |  |
| `bunting` | Bandeirinhas | 6 × 0.85 × 0.05 |  | `long`; `sag` |
| `goal` | Baliza | 5.3 × 2.3 × 1.9 |  |  |
| `hoop` | Cesto de básquete | 1.9 × 4 × 1.7 |  |  |
| `cone` | Cone | 0.5 × 0.72 × 0.5 |  |  |
| `tires` | Pneus | 1.1 × 1.2 × 1.1 |  |  |
| `clothesline` | Estendal | 4.6 × 2.2 × 0.8 |  |  |

### Coisas {#pieces-things}

| `piece` | | Medidas | Já faz | Em `with` |
|---|---|---|---|---|
| `coin` | Moeda | 0.64 × 0.9 × 0.2 | `take` |  |
| `gem` | Pedra preciosa | 0.5 × 0.8 × 0.55 | `take` |  |
| `star` | Estrela | 0.9 × 1.1 × 0.35 | `take` |  |
| `key` | Chave | 0.45 × 1.1 × 0.14 | `take` |  |
| `heart` | Coração | 0.9 × 0.95 × 0.35 | `take` |  |
| `ball.beach` | Bola de praia | 1 × 1 × 1 |  |  |
| `ball.foot` | Bola de futebol | 0.44 × 0.44 × 0.44 |  |  |
| `crate` | Caixote | 1 × 1 × 1 |  |  |
| `barrel` | Barril | 0.86 × 1.1 × 0.86 |  |  |
| `gift` | Presente | 0.9 × 1.05 × 0.9 |  |  |
| `lantern` | Candeeiro | 0.44 × 0.75 × 0.44 |  |  |
| `balloon` | Balão | 0.7 × 2 × 0.7 |  |  |
| `kite` | Papagaio | 1.25 × 2.5 × 0.1 |  |  |
| `fruit.mango` | Manga | 0.3 × 0.34 × 0.3 |  |  |
| `fruit.melon` | Melancia | 0.62 × 0.52 × 0.52 |  |  |
| `fruit.pineapple` | Ananás | 0.55 × 0.7 × 0.55 |  |  |
| `cup` | Taça | 1.05 × 1.15 × 0.7 |  |  |

### Luz {#pieces-light}

| `piece` | | Medidas | Já faz | Em `with` |
|---|---|---|---|---|
| `fire.camp` | Fogueira | 1.65 × 1.05 × 1.6 |  |  |
| `torch` | Tocha | 0.45 × 2.3 × 0.45 |  |  |
| `lantern.paper` | Lanterna de papel | 0.7 × 1.05 × 0.7 |  |  |
| `string.lights` | Fio de luzes | 6 × 0.75 × 0.1 |  | `long`; `sag` |

### Água {#pieces-water}

| `piece` | | Medidas | Já faz | Em `with` |
|---|---|---|---|---|
| `pool.round` | Lago pequeno | 4.65 × 1.1 × 4.5 | `swims` |  |
| `fountain` | Fonte | 4.4 × 3 × 4.4 |  |  |
| `falls` | Quedas | 16.7 × 21 × 10.35 |  | `wide`; `high`; `bend`; `river`; `mist` |
| `rainbow` | Arco-íris | 22 × 11 × 0.1 |  | `wide` |
| `well` | Poço | 2.5 × 2.75 × 2.2 |  |  |

### Andar {#pieces-rides}

| `piece` | | Medidas | Já faz | Em `with` |
|---|---|---|---|---|
| `car.candongueiro` | Candongueiro | 2.15 × 2.25 × 4.8 | `rides` |  |
| `car.buggy` | Buggy | 2.2 × 1.75 × 3.2 | `rides` |  |
| `moto.kupapata` | Kupapata | 1.65 × 1.55 × 3.65 | `rides` |  |
| `boat.dongo` | Dongo | 1 × 0.75 × 5 | `rides` |  |
| `boat.small` | Barco de pesca | 1.85 × 1.2 × 4.65 | `rides` |  |
| `glider` | Asa | 4.6 × 1.9 × 2.4 | `rides` |  |
