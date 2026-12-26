/**
 * Tests that play your game, on as many phones as they ask for.
 *
 * ```ts
 * import { expect, test } from 'zwo/test';
 *
 * test('two race', async ({ play }) => {
 *   const [yara, kiluanji] = await play(2);
 *   await yara.tap('text=Começar');
 *   await kiluanji.see('#go');
 *   await yara.drag([['50%', '80%'], ['50%', '20%']]);
 *   expect(await kiluanji.eval(() => game.score)).toBe(1);
 * });
 * ```
 *
 * Put them in `tests/*.test.ts` and run `zwo test`. `zwo test --show` lets you watch.
 *
 * A filter and a theme are tried here too, with no phone: ask for `filter`, or for `theme`.
 *
 * ```ts
 * test('it gets warmer', async ({ filter }) => {
 *   const [before, after] = [await filter.plain(), await filter.draw({ strength: 1 })];
 *   expect(after.average().r).toBeGreaterThan(before.average().r);
 * });
 * test('words can be read at night', ({ theme }) => {
 *   expect(theme.dark.contrast('text', 'background')).toBeGreaterThan(4.5);
 * });
 * ```
 *
 * A mod is tried with the phones of `@zwosocial/mod/testing`, and a 3D world with those of `@zwosocial/world/testing`.
 */

/** A place on a phone: in its points, or in parts of the screen, as in `'50%'`. */
export type At = number | `${number}%`;

/** How a phone is set. */
export type PhoneSet = {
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

/** One phone, and whoever holds it. */
export interface Player {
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

/** A colour, each part from 0 to 255. `light`: how bright it looks, from 0 to 1. */
export type Color = { r: number; g: number; b: number; a: number; hex: string; light: number };
/** What came out of a filter, point by point. */
export interface Drawn {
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
export type DrawHow = {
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
/** The filter of this project, drawn as a phone draws it. */
export interface FilterBench {
  /** The controls that people move. */
  readonly controls: readonly { id: string; name: { pt: string; en: string }; min: number; max: number; start: number }[];
  /** Draws it. The controls that are not said are where they begin. */
  draw(controls?: Record<string, number>, how?: DrawHow): Promise<Drawn>;
  /** The same picture with no filter on it. */
  plain(how?: DrawHow): Promise<Drawn>;
}
/** One side of a theme, with everything that it did not say as the app fills it in. */
export interface WornTheme {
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
/** The theme of this project, read as the app reads it. */
export interface ThemeBench {
  readonly light: WornTheme;
  readonly dark: WornTheme;
}

export type Given = {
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
export type Body = (given: Given) => Promise<void> | void;
export type TestOptions = {
  /** In ms. A minute, unless it is said. */
  timeout?: number;
};

interface Test {
  (name: string, body: Body, options?: TestOptions): void;
  skip(name: string, body: Body, options?: TestOptions): void;
  /** While there is one of these, only these are played. */
  only(name: string, body: Body, options?: TestOptions): void;
}
export declare const test: Test;

export interface Expects {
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
export declare function expect(got: unknown): Expects;
