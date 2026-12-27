/**
 * The same box as on a phone (modules/zwo-engine/cpp/box.c), for where WebAssembly runs as it is: the
 * browser, the Studio, the command line and the tests. Pure: it knows nothing of
 * workers or of time. Whoever opens it has to be able to throw it away (worker.ts).
 */

/** How a turn ended: the same words, and the same order, as `box_end` in box.h. */
export const FINE = 0;
export const THREW = 1;
export const TOO_DEEP = 3;
export const BROKE = 4;

export type BoxEars = {
  say: (text: string) => void;
  failed: (text: string) => void;
  /** In how many milliseconds to call `wake`. Less than zero: not at all. */
  later: (ms: number) => void;
};

export type Box = {
  run: (name: string, source: string, module: boolean) => number;
  /** No more scripts: what turns text into a program is taken away. */
  shut: () => void;
  tell: (text: string) => number;
  wake: () => number;
  /** One picture of a canvas, or null. */
  frame: (view: number, time: number) => { ended: number; drawn: ArrayBuffer | null };
  held: () => number;
};

type Doors = {
  memory: WebAssembly.Memory;
  _initialize: () => void;
  alloc: (n: number) => number;
  drop: (at: number) => void;
  start: (memory: number, stack: number) => number;
  run: (name: number, source: number, length: number, module: number) => number;
  shut: () => void;
  tell: (text: number, length: number) => number;
  wake: () => number;
  frame: (view: number, time: number) => number;
  used: () => number;
};

/** As in box.c. */
const MEMORY_MOST = 28 << 20;
const CALLS_MOST = 384 << 10;
/** As in engine.cpp: how long an error may be, and one picture, in bytes. */
const FAILED_MOST = 4096;
const DRAWN_MOST = 4 << 17;

/** Milliseconds: `now` only goes forward, and `date` is the one of the calendar. */
export type Clock = { now: () => number; date: () => number };
const REAL: Clock = { now: () => performance.now(), date: () => Date.now() };

export function openBox(engine: WebAssembly.Module, ears: BoxEars, clock: Clock = REAL): Box {
  const words = new TextDecoder();
  const bytes = new TextEncoder();
  let doors!: Doors;
  let drawn: ArrayBuffer | null = null;
  const text = (at: number, length: number) => words.decode(new Uint8Array(doors.memory.buffer, at, length));
  /** An error of whoever listens goes through the engine and out on the other side: it is not the engine that broke. */
  let theirs: { error: unknown } | null = null;
  const told = (tell: () => void): void => {
    try {
      tell();
    } catch (error) {
      theirs = { error };
      throw error;
    }
  };
  const { exports } = new WebAssembly.Instance(engine, {
    app: {
      say: (at: number, n: number) => told(() => ears.say(text(at, n))),
      failed: (at: number, n: number) => told(() => ears.failed(text(at, Math.min(n, FAILED_MOST)))),
      drawn: (at: number, n: number) => {
        drawn = n > DRAWN_MOST ? null : (doors.memory.buffer.slice(at, at + n) as ArrayBuffer);
      },
      later: ears.later,
      now: clock.now,
      date: clock.date,
      random: (at: number, n: number) => void crypto.getRandomValues(new Uint8Array(doors.memory.buffer, at, n)),
    },
  });
  doors = exports as Doors;
  doors._initialize();
  if (doors.start(MEMORY_MOST, CALLS_MOST)) throw new Error('There was no memory for a box.');

  /** A text in the box, with the zero that QuickJS wants after a script. */
  const put = (what: string): [at: number, length: number] => {
    const it = bytes.encode(what);
    const at = doors.alloc(it.length + 1);
    if (!at) throw new RangeError('It does not fit in the box.');
    const room = new Uint8Array(doors.memory.buffer, at, it.length + 1);
    room.set(it);
    room[it.length] = 0;
    return [at, it.length];
  };
  /** A fault of the engine is an error of WebAssembly here. After one, the box is not used again. */
  const turn = (what: () => number): number => {
    try {
      return what() ? THREW : FINE;
    } catch (e) {
      if (theirs) {
        const { error } = theirs;
        theirs = null;
        throw error;
      }
      return e instanceof RangeError ? TOO_DEEP : BROKE;
    }
  };
  return {
    run: (name, source, module) =>
      turn(() => {
        const [n] = put(name);
        const [s, length] = put(source);
        const bad = doors.run(n, s, length, module ? 1 : 0);
        doors.drop(n);
        doors.drop(s);
        return bad;
      }),
    shut: () => doors.shut(),
    tell: (what) =>
      turn(() => {
        const [t, length] = put(what);
        const bad = doors.tell(t, length);
        doors.drop(t);
        return bad;
      }),
    wake: () => turn(() => doors.wake()),
    frame: (view, time) => {
      drawn = null;
      return { ended: turn(() => doors.frame(view, time)), drawn };
    },
    held: () => doors.used(),
  };
}
