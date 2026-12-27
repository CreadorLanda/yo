export type Sent = { text: string; type?: string; data?: unknown; from: string };
/** Something that the app did because the mod asked for it. */
export type Did =
  | { what: 'effect'; name: string }
  | { what: 'toast'; text: string; kind: string }
  | { what: 'confirm'; title: string }
  | { what: 'insert'; text: string }
  | { what: 'haptic' | 'close' }
  | { what: 'sound'; file: string }
  | { what: 'net'; url: string; method: string };

/** What a mod draws in one place: a message, a page, a sheet. */
export type Page = {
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

export type Phone = {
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

export type Options = {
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

export type Group = {
  phones: Phone[];
  /** Waits until there is nothing on the way: messages and what was shared have reached everybody, and were drawn. */
  settle(): Promise<void>;
  /** Lets time go by on all of them, with their timers. It takes no time at all: `wait(60_000)` is a minute for the mod. */
  wait(ms: number): Promise<void>;
};

/** A group with the mod on every phone. `entry` is its first file, or the script itself. Yara, Kiala and Nzinga, if nobody is named. */
export type MakeGroup = (entry: string | { source: string }, people?: readonly string[], options?: Omit<Options, 'people'>) => Promise<Group>;
/** One phone. The others of the chat are there, and have no mod. */
export type MakePhone = (entry: string | { source: string }, options?: Options) => Promise<Phone & Pick<Group, 'settle' | 'wait'>>;
