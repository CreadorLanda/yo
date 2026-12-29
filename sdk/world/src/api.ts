import type { Room, Stop } from '@zwosocial/games';
import type { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import type { Doings, Finding, Ground, Rules, Sky, Thing as ThingFile, WorldFile } from './format.ts';
import type { PersonLook } from './look.ts';
import type { Both, Piece, V3 } from './piece.ts';
import type { Cast, Doing, Mood, Move, Puff } from './seen.ts';

/** Words: the same in every language, or one for each. */
export type Words = string | Both;
/** A place: three numbers, a thing, somebody, or the name of a thing. */
export type Where = V3 | Thing | Person | string;
/** Which things: by name, by tag, by piece (`tree.palm`), or one of them. */
export type Which = string | Thing;
/** What a game can keep and everybody can see: whatever JSON can say. */
export type Value = string | number | boolean | null | readonly Value[] | { readonly [key: string]: Value };

/** Something to put in a world: a line of the world file, where only the piece and the place have to be said. */
export type NewThing = Omit<Partial<ThingFile>, 'at'> & { piece: string; at: Where };

/** Something in the world. The same object for as long as it is there, and what is changed in it is seen by everybody. */
export interface Thing {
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
  does(what: { [K in keyof Doings]: Doings[K] | true }): void;
  /** A knock, in metres a second, for what falls and rolls. */
  push(by: V3): void;
  /** Trembles for a moment. */
  shake(): void;
  /** Opens or closes a door by hand. */
  open(yes?: boolean): void;
  /** Takes it out of the world. */
  drop(): void;
}

/** Somebody who plays: a friend, you, or a `bot`. */
export interface Person {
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

/** Somebody who is not a person, and does what the code says. One phone moves them, and everybody sees it. */
export interface Bot extends Person {
  /** Walks there, around what is in the way, and says when they arrived. */
  go(to: Where, how?: { run?: boolean; near?: number }): Promise<boolean>;
  /** Goes after somebody, until something else is said. */
  follow(who: Person | Thing, how?: { run?: boolean; near?: number }): void;
  /** Looks at somebody or something. `null` looks ahead. */
  face(at: Where | null): void;
  jump(): void;
  /**
   * The code has the stick itself, on the phone that moves them, in every step: `x` and `z` in the world, 1 is a run, and the jump
   * for as long as it is held. `null` gives it back.
   */
  steer(how: ((seconds: number) => { x: number; z: number; jump?: boolean }) | null): void;
  stop(): void;
  wait(seconds: number): Promise<void>;
  /** When somebody comes this near, and when they press the button beside the bot. */
  on(event: 'near' | 'press', hear: (who: Person) => void): Stop;
  leave(): void;
}

/** A world that was laid in this one. */
export interface Laid {
  readonly things: readonly Thing[];
  /** One of its things, by its name, its tag or its piece. */
  find(which: string): Thing | undefined;
  /** Takes all of it out of the world. Every phone runs this line too. */
  drop(): void;
}

export interface Rounds {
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
export type RoundsHow = {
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

export interface Playing {
  stop(): void;
  loud(much: number): void;
}
export type SoundHow = {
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
/** The sounds that the kit makes by itself, with no file. */
export type KitSound = 'coin' | 'bounce' | 'jump' | 'land' | 'splash' | 'door' | 'click' | 'win' | 'lose' | 'pop' | 'hit' | 'whoosh' | 'tick' | 'go' | 'check' | 'step';

export interface Camera {
  /** Behind the person, turned by the thumb. As it is at the beginning. */
  follow(how?: { far?: number; high?: number; who?: Person }): void;
  /** From the side, for games in a line. `from`: degrees around the world. */
  side(how?: { far?: number; high?: number; from?: number }): void;
  /** From above. */
  above(how?: { far?: number; from?: number }): void;
  /** Out of the eyes of the person. */
  first(): void;
  /** From one place, looking at something. */
  still(at: V3, to: Where): void;
  /** Goes through these places, looking at something or ahead, and then back to what it was. */
  path(places: readonly V3[], how?: { in?: number; to?: Where }): Promise<void>;
  /** Turns to somewhere while it follows, for so many seconds. The thumb that turns it always wins. */
  look(to: Where, seconds?: number): void;
  /** A small jolt. Whoever asked for less movement does not get it. */
  shake(much?: number): void;
  /** Drops on the glass, 0 to 1, as near a great fall. Whoever asked for less movement does not get them. */
  wet(much: number): void;
}

export interface Button {
  /** Something else is written on it, or it cannot be pressed now. */
  show(yes: boolean): void;
  words(words: Words): void;
  ready(yes: boolean): void;
  drop(): void;
}

/** What is heard, and what is told. `who` is the person of this phone, but in `leave`. */
export interface WorldEvents {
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

export interface World {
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
  lay(file: unknown, how: { slot: number; at: V3; turn?: number; flip?: boolean }): Laid;
  /** How high the water is now, or `null`. */
  water(): number | null;
  /** The water of the land goes to this height in so many seconds, for everybody. */
  water(high: number, seconds?: number): void;
  /** Writes down how the person of this phone goes from now on. `stop()` gives it as a text that can be kept. */
  record(): { stop(): string };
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
  bot(how: { /** The same on every phone, for one who comes and goes. Without it they are told apart by the order in which they are made. */ id?: string; name?: string; at: Where; turn?: number; look?: Partial<PersonLook> | string; says?: Words; /** They are in the rounds as people are: they arrive, win, and begin again with the others. */ plays?: boolean }): Bot;

  /** Words on the screens of all, or of one: in the middle, big, for a moment. */
  title(words: Words, more?: { small?: Words; seconds?: number; to?: Person }): void;
  message(words: Words, more?: { seconds?: number; to?: Person }): void;
  /** Three, two, one. */
  count(from?: number): Promise<void>;
  /** A clock that goes down to this many seconds from now. `null` takes it away. */
  clock(seconds: number | null): void;
  /** Shows a value of the person, or of the world, in the corner. What things give is shown by itself. */
  points(name: string, how?: { words?: Words; of?: number; icon?: string; show?: boolean }): void;
  /** An arrow at the edge of the screen to what is far away, for everybody or for one. `null` takes it away. */
  arrow(at: Where | null, words?: Words, how?: { to?: Person }): void;
  /** The list of everybody by a value. `null` takes it away. */
  places(by: string | null, order?: 'more' | 'less'): void;

  /** Plays a sound of the kit, or a file of the game. */
  sound(name: KitSound | (string & {}), how?: SoundHow): Playing;
  /** Goes round and round, under everything. `null` stops it. */
  music(file: string | null, how?: { loud?: number }): void;
  /**
   * Where a game that makes its own sounds puts them: `null` until the first touch, which is when a phone lets a page sound. The
   * kit wakes it, and hushes it in a pause.
   */
  readonly audio: { context: AudioContext; out: AudioNode } | null;
  /** A burst of something. */
  puff(kind: Puff, at: Where, how?: { color?: string; much?: number; way?: V3 }): void;

  /** One more button for the thumb, up to three. */
  button(how: { words: Words; icon?: string; key?: string; wait?: number }, press: (who: Person) => void): Button;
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

export type ModelHow = {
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

export type OpenHow = {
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

export type { Cast, Room, Stop, WorldFile };
