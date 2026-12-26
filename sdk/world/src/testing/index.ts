import type { Room, Zwo } from '@zwosocial/games';
import type { OpenHow, Person, Playing, World } from '../api.ts';
import { NOBODY, type Face } from '../face.ts';
import * as format from '../format.ts';
import type { Game } from '../game.ts';
import * as looks from '../look.ts';
import { PIECES } from '../pieces/index.ts';
import * as clay from '../pieces/tools.ts';
import type { V3 } from '../piece.ts';
import type { Move } from '../seen.ts';
import { ready } from '../ready.ts';
import type { Somebody } from '../somebody.ts';
import { Table, type Network, type Seat } from './net.ts';
import { through, type Through } from './through.ts';

/**
 * A world with no screen: the same physics, the same people, the same rooms, and a time of its own, so that a minute of
 * playing takes a moment and always goes the same way.
 *
 *   const { phones: [yara, kiala], wait } = await play('src/main.ts', ['Yara', 'Kiala']);
 *   yara.go([4, 0], 'run');
 *   await wait(3);
 *   assert.equal(kiala.sees('Yara').get('moedas'), 1);
 */
export type { Network } from './net.ts';
export type Sounded = { at: number; name: string };
export type PlayHow = {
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
/** What a script is given, when it is written in the test itself. */
export type Script = (on: { open: (file: unknown, how?: OpenHow) => Promise<World>; zwo: Zwo }) => unknown;

const FRAME = 1 / 60;
const real = { setTimeout: globalThis.setTimeout, setImmediate: globalThis.setImmediate, now: performance.now.bind(performance), date: Date.now };
/** Lets everything that was waiting for a promise go on. */
const breath = () => new Promise<void>((done) => (real.setImmediate ? real.setImmediate(done) : real.setTimeout(done)));

/** The hands, the eyes and the ears of somebody who plays in a test. */
export class Phone {
  /** What was written on the screen, and what was heard, in order. */
  readonly read: string[] = [];
  readonly heard: Sounded[] = [];
  readonly shared: unknown[] = [];
  /** What the button beside the thumb does now. */
  offers: string | null = null;
  /** The points in the corner. */
  readonly points: Record<string, number> = {};
  /** What each one said over their head, as it is seen here. */
  readonly said: { who: string; words: string }[] = [];
  readonly puffs: { kind: string; at: V3 }[] = [];
  readonly buttons = new Map<string, string>();
  /** @internal */
  game!: Game;
  /** @internal */
  seat: Seat | null = null;
  private to: { at: () => V3; run: boolean; near: number } | null = null;
  private way: { x: number; z: number } | null = null;
  private jumps = 0;
  /** What broke in the script of this phone. @internal */
  readonly broken: unknown[] = [];

  /** @internal */
  constructor(
    private readonly lab: Lab,
    readonly name: string,
    readonly watching: boolean,
  ) {}
  get world(): World {
    return this.game;
  }
  get me(): Person {
    return this.game.me;
  }
  get at(): V3 {
    return this.game.me.at;
  }
  get state() {
    return this.game.me.state;
  }
  get get(): Person['get'] {
    return this.game.me.get.bind(this.game.me) as Person['get'];
  }
  /** Somebody else, as this phone sees them now. */
  sees(name: string): Person {
    const who = this.game.people.find((p) => p.name === name);
    if (!who) throw new Error(`${this.name} does not see anybody called ${name}. There ${this.game.people.length === 1 ? 'is' : 'are'} ${this.game.people.map((p) => p.name).join(', ')}.`);
    return who;
  }

  /** Goes there, in a straight line: `[x, z]`, `[x, y, z]`, or the name of a thing or of a person. They stop when they arrive. */
  go(to: readonly [x: number, z: number] | V3 | string, how: 'walk' | 'run' = 'run', near = 0.3) {
    this.way = null;
    const at = (): V3 => {
      if (typeof to !== 'string') return to.length === 2 ? [to[0], 0, to[1]] : (to as V3);
      const who = this.game.people.find((p) => p.name === to);
      return who ? who.at : this.game.where(to);
    };
    at();
    this.to = { at, run: how === 'run', near };
  }
  /** Pushes the stick that way and leaves it there. Degrees: 0 is +z and 90 is +x. */
  push(degrees: number, much = 1) {
    this.to = null;
    this.way = { x: Math.sin((degrees * Math.PI) / 180) * much, z: Math.cos((degrees * Math.PI) / 180) * much };
  }
  stop() {
    this.to = this.way = null;
  }
  /**
   * Goes over the things with this name or tag, in the order of the file, as somebody who has done it before: jumps where the
   * ground ends, waits for what moves, and goes on from where they are put back when they fall.
   */
  through(which: string, { seconds = 120 }: { seconds?: number } = {}): Promise<Through> {
    return through(this, which, this.lab.wait, seconds);
  }
  /** Presses the jump, and holds it for so many seconds. */
  jump(held = 0.35) {
    this.jumps = held;
  }
  /** Presses the button beside the thumb: what it does is in `offers`. */
  press() {
    if (!this.offers) throw new Error(`There is nothing that ${this.name} can press here.`);
    this.to = null;
    this.game.pressAct();
  }
  /** Presses one of the buttons of the game, by its words. */
  button(words: string) {
    const id = [...this.buttons].find(([, w]) => w === words)?.[0];
    if (!id) throw new Error(`${this.name} has no button "${words}". There is ${[...this.buttons.values()].join(', ') || 'none'}.`);
    this.game.pressButton(id);
  }
  /** Says one of the phrases. */
  say(words: string) {
    const n = this.phrases.indexOf(words);
    if (n < 0) throw new Error(`"${words}" is not one of the phrases: ${this.phrases.join(', ')}.`);
    this.game.sayPhrase(n);
  }
  phrases: readonly string[] = [];
  play(move: Move) {
    this.game.me.play(move);
  }
  /** Another network for this phone alone. */
  network(how: Network) {
    if (this.seat) this.seat.network = how;
  }
  /** Its network falls for so many seconds, and comes back by itself. */
  falls(seconds: number) {
    if (this.seat) this.lab.table.falls(this.seat, seconds);
  }
  /** Leaves for good. */
  leaves() {
    this.game.close();
  }

  /** What the finger wants in this step. @internal */
  wishes() {
    const { wish } = this.game.me as Somebody;
    [wish.x, wish.z] = this.way ? [this.way.x, this.way.z] : [0, 0];
    wish.jump = this.jumps > 0;
    this.jumps = Math.max(0, this.jumps - FRAME);
    if (!this.to) return;
    const [at, to] = [this.at, this.to.at()];
    const [dx, dz] = [to[0] - at[0], to[2] - at[2]];
    const far = Math.hypot(dx, dz);
    if (far < this.to.near) {
      this.to = null;
      return;
    }
    const much = this.to.run && far > 1 ? 1 : 0.45;
    [wish.x, wish.z] = [(dx / far) * much, (dz / far) * much];
  }

  /** What is told to this phone, written down. @internal */
  readonly face: Face = {
    ...NOBODY,
    sound: (name) => {
      this.heard.push({ at: this.lab.now / 1000, name });
      return QUIET;
    },
    say: (who, words) => void this.said.push({ who: who.name, words }),
    puff: (kind, at) => void this.puffs.push({ kind, at }),
    title: (words, small) => void this.read.push(small ? `${words} ${small}` : words),
    message: (words) => void this.read.push(words),
    podium: (_who, _turn, words) => void (words && this.read.push(words.small ? `${words.big} ${words.small}` : words.big)),
    count: (left) => void this.read.push(String(left)),
    bubble: (item, words) => {
      if (words !== null && this.bubbles.get(item.id) !== words) this.read.push(words);
      if (words === null) this.bubbles.delete(item.id);
      else this.bubbles.set(item.id, words);
    },
    points: (name, how) => {
      if (how) this.points[name] = how.value;
      else delete this.points[name];
    },
    act: (what) => void (this.offers = what?.words ?? null),
    button: (id, how) => void (how ? this.buttons.set(id, how.words) : this.buttons.delete(id)),
    phrases: (all) => void (this.phrases = all),
  };
  private readonly bubbles = new Map<string, string>();
}
const QUIET: Playing = { stop() {}, loud() {} };

type Timer = { at: number; every?: number; run: (...given: unknown[]) => void; given: unknown[] };
/** All the phones of a test, the table between them, and their time. @internal */
export class Lab {
  /** Milliseconds since the beginning. */
  now = 0;
  readonly phones: Phone[] = [];
  readonly table: Table;
  private readonly timers = new Map<number, Timer>();
  private timer = 1;
  private seed: number;
  private inside = 0;
  constructor(readonly how: PlayHow) {
    this.seed = (how.seed ?? 1) >>> 0;
    this.table = new Table(
      () => this.now,
      () => this.luck(),
      this.seed,
    );
  }
  luck() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 2 ** 32;
  }

  /** Runs something in the time of the test: clocks and timers are its own meanwhile. */
  async within<T>(does: () => Promise<T> | T): Promise<T> {
    if (!this.inside++) this.enters();
    try {
      return await does();
    } finally {
      // Of many who wait at once, the last one puts the clocks back.
      if (!--this.inside) this.exits();
    }
  }
  private exits = () => {};
  private enters() {
    const g = globalThis as unknown as Record<string, unknown>;
    const was = { setTimeout: g.setTimeout, clearTimeout: g.clearTimeout, setInterval: g.setInterval, clearInterval: g.clearInterval, requestAnimationFrame: g.requestAnimationFrame };
    const later = (run: Timer['run'], ms = 0, every: number | undefined, given: unknown[]) => {
      this.timers.set(this.timer, { at: this.now + Math.max(0, ms), every, run, given });
      return this.timer++;
    };
    const clear = (id: number) => void this.timers.delete(id);
    performance.now = () => this.now;
    Date.now = () => 1.8e12 + this.now;
    Object.assign(g, {
      setTimeout: (run: Timer['run'], ms?: number, ...given: unknown[]) => later(run, ms, undefined, given),
      setInterval: (run: Timer['run'], ms?: number, ...given: unknown[]) => later(run, ms, Math.max(1, ms ?? 1), given),
      clearTimeout: clear,
      clearInterval: clear,
      requestAnimationFrame: (run: (now: number) => void) => later(() => run(this.now), 0.001, undefined, []),
    });
    this.exits = () => {
      performance.now = real.now;
      Date.now = real.date;
      Object.assign(g, was);
    };
  }

  /** Lets this many seconds go by. */
  wait = (seconds: number): Promise<void> =>
    this.within(async () => {
      const end = this.now + seconds * 1000;
      while (this.now < end - 1e-6) await this.frame();
    });
  /** Lets time go by until something is so, and fails if it never is. */
  until = (what: () => unknown, seconds = 10, words = 'What was waited for'): Promise<void> =>
    this.within(async () => {
      const end = this.now + seconds * 1000;
      while (!what()) {
        if (this.now > end) throw new Error(`${words} did not happen in ${seconds} s.`);
        await this.frame();
      }
    });
  private next: Promise<void> | null = null;
  /** One picture. Whoever waits at the same time waits for the same one, so that many can be played at once. */
  frame(): Promise<void> {
    this.next ??= (async () => {
      try {
        // First everybody who waited for the last one does what they were going to do.
        if (this.inside > 1) await breath();
        await this.step();
      } finally {
        this.next = null;
      }
    })();
    return this.next;
  }
  private async step() {
    this.now += FRAME * 1000;
    for (;;) {
      const [id, it] = [...this.timers].filter(([, t]) => t.at <= this.now).sort(([, a], [, b]) => a.at - b.at)[0] ?? [];
      if (!it || id === undefined) break;
      if (it.every) it.at += it.every;
      else this.timers.delete(id);
      it.run(...it.given);
    }
    this.table.tick();
    for (const p of this.phones) {
      if (!p.game) continue;
      if (!p.game.begun) p.game.begin();
      p.wishes();
      const much = p.game.advance();
      for (const who of p.game.everybody) who.see(p.game.clockNow, much, FRAME);
      p.game.frame(FRAME);
    }
    this.table.tick();
    await this.read();
    const p = this.phones.find((it) => it.broken.length);
    if (p) throw p.broken.shift();
  }

  /** One more phone: somebody who comes when it has long begun, or who only watches. */
  joins = (name: string, how: { watch?: boolean } = {}): Promise<Phone> =>
    this.within(async () => {
      const phone = new Phone(this, name, !!how.watch);
      this.phones.push(phone);
      const script = this.script(phone, this.phones.length - 1);
      let done = false;
      script.then(
        () => (done = true),
        (e) => {
          phone.broken.push(e);
          done = true;
        },
      );
      // The world opens in real time, and the script goes on in the time of the test.
      const from = real.now();
      while (!phone.game && !done) {
        await breath();
        if (real.now() - from > 60000) throw new Error(`The script of ${name} never opened a world.`);
      }
      if (phone.broken.length) throw phone.broken.shift();
      if (!phone.game) throw new Error('The script ended without opening a world: it has to call open().');
      await this.read();
      await this.frame();
      return phone;
    });
  script: (phone: Phone, n: number) => Promise<unknown> = async () => {};

  open(phone: Phone) {
    return async (file: unknown, how: OpenHow = {}): Promise<World> => {
      const { ready: _, ...rest } = { ready: 0, ...how };
      const game = await ready(typeof file === 'string' && !file.trimStart().startsWith('{') ? await this.fileOf(file) : file, rest, {
        clock: () => this.now / 1000,
        me: { id: `me-${phone.name}`, name: phone.name, look: this.how.looks?.[phone.name] },
        pt: (this.how.lang ?? 'pt') === 'pt',
        face: phone.face,
        modelOf: (name, h) => this.reads(import('./models.ts').then((m) => m.modelOf(this.how.folder ?? '.', name, h))),
      });
      if (how.together) {
        phone.seat = this.table.enter(phone.name, phone.watching);
        phone.seat.network = this.how.network ?? {};
        game.joins(phone.seat.room as Room);
      }
      phone.game = game;
      return game;
    };
  }
  /** What is read from the disk takes no time here: nothing goes on until it is read. */
  private readonly reading = new Set<Promise<unknown>>();
  private reads<T>(it: Promise<T>): Promise<T> {
    const ends = it.then(() => {}, () => {}).then(() => void this.reading.delete(ends));
    this.reading.add(ends);
    return it;
  }
  private async read() {
    await breath();
    while (this.reading.size) {
      await Promise.all(this.reading);
      await breath();
    }
  }
  private async fileOf(path: string) {
    const { readFile } = await import('node:fs/promises');
    return readFile(path, 'utf8');
  }
  close = () => {
    for (const p of this.phones) p.game?.close();
  };
}

/** Zwo, as the script of a phone sees it in a test. */
function zwoOf(lab: Lab, phone: Phone): Zwo {
  const kept = new Map<string, unknown>();
  const best = new Map<string, number>();
  const pt = (lab.how.lang ?? 'pt') === 'pt';
  return {
    ready: async () => {},
    inApp: false,
    theme: { dark: false, main: '#5B3DF5', onMain: '#FFFFFF', pop: '#FFB90F', ground: '#F8F7FC', card: '#E9E6F5', ink: '#1B1730', dim: '#5C5675' },
    insets: { top: 0, right: 0, bottom: 0, left: 0 },
    lang: pt ? 'pt' : 'en',
    pt,
    calm: false,
    letters: 1,
    paused: false,
    start: undefined,
    can: () => true,
    player: async () => ({ id: `me-${phone.name}`, name: phone.name, look: lab.how.looks?.[phone.name] }),
    rooms: { join: async () => phone.seat?.room ?? null },
    leaderboard: {
      submit: async ({ score, board = '' }) => {
        best.set(board, Math.max(score, best.get(board) ?? score));
        return { best: best.get(board)!, rank: 1 };
      },
      top: async ({ board = '' } = {}) => (best.has(board) ? [{ rank: 1, name: phone.name, score: best.get(board)!, me: true }] : []),
    },
    storage: { get: ((key: string, other: unknown) => kept.get(key) ?? other) as Zwo['storage']['get'], set: (key, value) => !!kept.set(key, value), remove: (key) => void kept.delete(key), keys: () => [...kept.keys()] },
    invite: async () => true,
    share: async (card) => {
      phone.shared.push(card);
      return true;
    },
    exit: () => {},
    haptic: () => {},
    progress: () => {},
    painted: () => {},
    on: () => () => {},
    mix: (a) => a,
  };
}

/** Everything that `@zwosocial/world` gives a script, on one phone of the test. */
const kitOf = (lab: Lab, phone: Phone) => ({ ...format, ...looks, PIECES, clay, open: lab.open(phone) });

/** The phones of a test, and their time. */
export type Test = {
  readonly phones: Phone[];
  /** Lets this many seconds go by. */
  wait(seconds: number): Promise<void>;
  /** Lets time go by until something is so, and fails if it is not after so many seconds. */
  until(what: () => unknown, seconds?: number, words?: string): Promise<void>;
  /** One more phone: somebody who comes when it has long begun, or who only watches. */
  joins(name: string, how?: { watch?: boolean }): Promise<Phone>;
  close(): void;
  /** @internal */
  lab: Lab;
};

/**
 * Opens a game on as many phones as there are names. `what` is the file that begins it, a world file, or a function with the
 * script in it.
 */
export async function play(what: string | Script | format.WorldFile | object, names: readonly string[] = ['Yara'], how: PlayHow = {}): Promise<Test> {
  const lab = new Lab(how);
  if (typeof what === 'function') lab.script = async (phone) => (what as Script)({ open: lab.open(phone), zwo: zwoOf(lab, phone) });
  else if (typeof what === 'object' || /\.json$/.test(what)) lab.script = (phone) => lab.open(phone)(what, { together: true });
  else {
    const { bundled } = await import('./script.ts');
    const run = await bundled(what);
    lab.script = (phone, n) => run(n, { world: kitOf(lab, phone), games: { zwo: zwoOf(lab, phone) } });
  }
  for (const name of names) await lab.joins(name);
  return { phones: lab.phones, wait: lab.wait, until: lab.until, joins: lab.joins, close: lab.close, lab };
}
