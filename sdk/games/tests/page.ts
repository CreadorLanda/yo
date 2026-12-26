/** A page with an app around it, made of plain objects: enough of a browser for the SDK, and a clock that the test turns. */
import { mock } from 'bun:test';
import type { Hello } from '../src/line';
import { roomOf } from '../src/room';
import type { Zwo } from '../src/types';
import { createZwo } from '../src/zwo';

export type Said = { [field: string]: unknown; type?: string; zwo?: string; id?: number; what?: string };
export type App = {
  zwo: Zwo;
  /** All that the game said, in order. */
  said: Said[];
  of: (type: string) => Said[];
  /** What the console was told. */
  words: string[];
  /** Says something to the game. */
  say: (m: object) => void;
  /** Answers the last thing asked of this kind. */
  answer: (what: string, value: unknown, error?: string) => void;
  /** Sends what a room has to say. */
  events: (...events: unknown[][]) => void;
  /** Lets time pass, and everything that was waiting for it happen. */
  pass: (ms?: number) => Promise<void>;
  breaks: (message: string, error?: Error) => void;
  /** Something that another window says to this one, with a line of its own. */
  stranger: (m: object) => void;
  style: Map<string, string>;
};

export const HELLO: Hello = {
  theme: { dark: false, main: '#5B3DF5' },
  insets: [48, 0, 20, 0],
  name: 'Nzinga',
  lang: 'pt',
  calm: false,
  caps: ['player', 'share', 'invite', 'score', 'scores', 'join', 'leave'],
  store: { level: 3 },
};

type Timer = { at: number; every?: number; run: (...given: unknown[]) => void; given: unknown[] };

export type How = {
  hello?: Partial<Hello>;
  /** `phone`: over a web view. `frame`: over a port. `mute`: in a frame of a page that is not Zwo. */
  as?: 'phone' | 'frame' | 'mute';
  /** How long the app takes to answer. */
  after?: number;
  /** The `zwo-game.json` beside the page. */
  manifest?: object;
  /** What stands in for the app when there is none. */
  alone?: Parameters<typeof createZwo>[0];
};

export async function page({ hello = {}, as = 'frame', after = 0, manifest, alone }: How = {}): Promise<App> {
  let now = 5000;
  let next = 1;
  const timers = new Map<number, Timer>();
  const ears = new Map<string, Set<(e: unknown) => void>>();
  const said: Said[] = [];
  const words: string[] = [];
  const style = new Map<string, string>();
  const all: Hello = { ...HELLO, ...hello };
  if (hello.caps === undefined && 'caps' in hello) delete all.caps;

  const g = globalThis as unknown as Record<string, unknown>;
  const later = (run: Timer['run'], ms = 0, every: number | undefined, given: unknown[]) => {
    timers.set(next, { at: now + ms, every, run, given });
    return next++;
  };
  Object.assign(g, {
    window: g,
    setTimeout: (run: Timer['run'], ms?: number, ...given: unknown[]) => later(run, ms, undefined, given),
    setInterval: (run: Timer['run'], ms: number, ...given: unknown[]) => later(run, ms, ms, given),
    clearTimeout: (id: number) => timers.delete(id),
    clearInterval: (id: number) => timers.delete(id),
    requestAnimationFrame: (run: Timer['run']) => later(run, 16, undefined, []),
    addEventListener: (name: string, hear: (e: unknown) => void) => ears.set(name, (ears.get(name) ?? new Set()).add(hear)),
    removeEventListener: (name: string, hear: (e: unknown) => void) => ears.get(name)?.delete(hear),
    document: { documentElement: { style: { setProperty: (name: string, value: string) => style.set(name, value) } } },
    location: { protocol: 'https:', pathname: '/g/x/', search: '' },
    fetch: mock(() => (manifest ? Promise.resolve({ json: () => Promise.resolve(manifest) }) : Promise.reject(new Error('404')))),
    ReactNativeWebView: undefined,
    zwoHear: undefined,
    parent: undefined,
  });
  performance.now = () => now;
  const tell = (name: string, e: unknown) => ears.get(name)?.forEach((hear) => hear(e));
  console.warn = (...given: unknown[]) => void words.push(given.join(' '));

  let toGame: (m: object) => void = () => {};
  const heard = (text: unknown) => {
    // Over a phone it is text or nothing, and the same is asked of a frame.
    if (typeof text !== 'string') throw new Error(`the app was told something that is not text: ${typeof text}`);
    said.push(JSON.parse(text) as Said);
  };
  /** What crosses a line is a copy. */
  const copy = <T>(m: T): T => JSON.parse(JSON.stringify(m)) as T;
  const greet = (send: () => void) => (after ? later(send, after, undefined, []) : send());

  if (as === 'phone') {
    g.parent = g;
    g.ReactNativeWebView = {
      postMessage(text: string) {
        const m = JSON.parse(text) as Said;
        if (m.zwo !== 'here') return heard(text);
        said.push(m);
        toGame = (it) => (g.zwoHear as (m: object) => void)(copy(it));
        greet(() => toGame({ zwo: 'hello', hello: all }));
      },
    };
  } else {
    const port = { onmessage: undefined as ((e: { data: unknown }) => void) | undefined, postMessage: heard };
    g.parent = {
      postMessage(m: Said) {
        said.push(m);
        if (as === 'mute') return;
        toGame = (it) => port.onmessage?.({ data: copy(it) });
        greet(() => tell('message', { source: g.parent, ports: [port], data: { zwo: 'hello', hello: copy(all) } }));
      },
    };
  }

  const settle = async () => {
    for (let i = 0; i < 12; i++) await Promise.resolve();
  };
  const app: App = {
    zwo: createZwo(alone ?? (() => Promise.reject(new Error('there is none here'))), roomOf),
    said,
    of: (type) => said.filter((m) => m.type === type),
    words,
    style,
    say: (m) => toGame(m),
    answer(what, value, error) {
      const { id } = said.filter((m) => m.what === what || m.type === what).at(-1) ?? {};
      toGame(error ? { id, error } : { id, value });
    },
    events: (...events) => toGame({ room: events }),
    breaks: (message, error) => tell('error', { message, error }),
    stranger: (data) => tell('message', { source: {}, ports: [{ postMessage() {} }], data }),
    async pass(ms = 0) {
      await settle();
      const end = now + ms;
      for (;;) {
        const [id, it] = [...timers].filter(([, t]) => t.at <= end).sort(([, a], [, b]) => a.at - b.at)[0] ?? [];
        if (!it || id === undefined) break;
        now = Math.max(now, it.at);
        if (it.every) it.at += it.every;
        else timers.delete(id);
        it.run(...it.given);
        await settle();
      }
      now = end;
      await settle();
    },
  };
  return app;
}

/** The same, with the game ready and a room open in it. */
export const PEOPLE = [
  { id: 'a', name: 'Ana', seat: 0 },
  { id: 'b', name: 'Bento', seat: 1 },
  { id: 'c', name: 'Cátia', seat: 2 },
];
export async function table(here: object = {}, how: How = {}) {
  const app = await page(how);
  const ready = app.zwo.ready();
  await app.pass();
  await ready;
  const joining = app.zwo.rooms.join();
  await app.pass();
  app.events(['here', { me: 'b', people: PEOPLE, host: 'a', state: {}, mine: {}, seed: 7, clock: 1000, ...here }]);
  app.answer('join', true);
  const room = (await joining)!;
  await app.pass();
  app.said.length = 0;
  return { ...app, room };
}
