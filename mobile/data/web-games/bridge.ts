/**
 * The line between the app and a game in a closed page (#753). It is all a
 * game has: it cannot reach the network, the phone or the page around it, so
 * whatever it wants it asks for here, and what is not in this file it cannot
 * have. The other end is games/sdk/zwo.ts. Pure.
 *
 * A game is somebody else's program. Nothing it says is taken as it comes, and
 * one that shouts is not listened to.
 */

import { readProbe, type Probe } from '@/data/web-games/probe';

/** The version of the line that this app speaks. */
export const WIRE = 1;

/** What a game is told of who plays and where. No account, no number, nobody else. */
export type Hello = {
  theme: { dark: boolean; main: string };
  /** What the phone and the app's own strip take from each side: top, right, bottom, left. */
  insets: [number, number, number, number];
  /** The first name this person shows. */
  name: string;
  lang: string;
  /** They asked for less movement. */
  calm: boolean;
  /** There is a chat to send a card to, and this person may write in it. */
  share: boolean;
  /** What the message that opened the game brought. */
  start?: { from?: string; data?: unknown };
  store: Record<string, unknown>;
};

export type ToGame =
  | { zwo: 'hello'; hello: Hello }
  | { say: 'pause' | 'resume' }
  | { say: 'theme'; hello: Pick<Hello, 'theme' | 'insets'> }
  | { id: number; value: unknown };

export type Heard =
  | { type: 'here' }
  | { type: 'painted' }
  | { type: 'alive' }
  | { type: 'haptic'; kind: 'light' | 'firm' | 'win' }
  | { type: 'store'; key: string; value: unknown }
  | { type: 'share'; id: number; card: unknown }
  /** Only from a version that is being tested. */
  | Probe;

const KINDS = ['light', 'firm', 'win'];
const KEY = /^[a-z][\w.-]{0,39}$/i;

export function readHeard(raw: unknown): Heard | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const m = raw as Record<string, unknown>;
  if (m.zwo === 'here') return m.v === WIRE ? { type: 'here' } : null;
  switch (m.type) {
    case 'painted':
    case 'alive':
      return { type: m.type };
    case 'haptic':
      return KINDS.includes(m.kind as string) ? { type: 'haptic', kind: m.kind as 'light' } : null;
    case 'store':
      return typeof m.key === 'string' && KEY.test(m.key) ? { type: 'store', key: m.key, value: m.value } : null;
    case 'share':
      return typeof m.id === 'number' && Number.isFinite(m.id) ? { type: 'share', id: m.id, card: m.card } : null;
    default:
      return readProbe(m);
  }
}

/**
 * Whether what was said in a web view was said by the page of the game. An
 * iPhone tells the address of the page. Android tells only its origin, and the
 * page of a game has none (`sandbox`, in the rules it comes with): that is
 * "null". A page from anywhere else would have an origin with a name.
 */
export const saidByGame = (from: string, { url }: { url: string }, android: boolean): boolean =>
  typeof from === 'string' && (from.startsWith(url) || (android && from === 'null'));

/** Over a slow network a game is a few hundred kilobytes. Past this it is not coming. */
export const OPENS_WITHIN = 25_000;
/** A game says it is there every second. After this long without a word it has stopped. */
export const SILENT_FOR = 6000;
/** This much at once, and this much a second after that. */
const AT_ONCE = 120;
const A_SECOND = 40;
/** In a version that is being tested the probe speaks as well, up to 200 lines a second, and must not take the game's turn to speak. */
const PROBED = 300;
/** What a game may keep in all is less than this, so nothing honest is longer. */
const SAID_MOST = 80 * 1024;

function parsed(raw: unknown): unknown {
  if (typeof raw !== 'string' || raw.length > SAID_MOST) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** The first word of a game in a web view, as text. */
export const isHere = (raw: unknown): boolean => readHeard(parsed(raw))?.type === 'here';

/**
 * How long a game that asked to send a card, and heard no, waits before it is
 * heard again: twice as long each time. The sheet that asks lies over the way
 * out, and a game could keep it there.
 */
export const restAfter = (refusals: number): number => Math.min(60_000, 1500 * 2 ** (refusals - 1));

export function gameBridge(on: (m: Heard) => void, now: () => number = Date.now, { probed = false } = {}) {
  const [most, more] = probed ? [AT_ONCE + PROBED, A_SECOND + PROBED] : [AT_ONCE, A_SECOND];
  let left = most;
  let counted = now();
  let begun = counted;
  /** Its last word, from the first picture on. */
  let last: number | null = null;
  let paused: number | null = null;
  return {
    /** It is opened, or opened anew. */
    open() {
      begun = now();
      last = null;
      if (paused !== null) paused = begun;
    },
    /** Text, as it came. It is counted and measured before anything is made of it. */
    hear(raw: unknown) {
      const at = now();
      left = Math.min(most, left + ((at - counted) / 1000) * more);
      counted = at;
      if (left < 1) return;
      left--;
      const m = readHeard(parsed(raw));
      if (!m) return;
      if (last !== null || m.type === 'painted') last = at;
      on(m);
    },
    /** `late`: its first picture never came. `stuck`: it came, and then nothing was said for too long. */
    trouble(): 'late' | 'stuck' | null {
      if (paused !== null) return null;
      if (last === null) return now() - begun > OPENS_WITHIN ? 'late' : null;
      return now() - last > SILENT_FOR ? 'stuck' : null;
    },
    /** Nothing is owed while it is paused, and the time to open does not run. */
    pause(yes: boolean) {
      if (yes === (paused !== null)) return;
      if (paused === null) paused = now();
      else {
        begun += now() - paused;
        if (last !== null) last = now();
        paused = null;
      }
    },
  };
}

/** What a game may keep on this phone, for one account. */
const BOX_MOST = 64 * 1024;
const KEYS_MOST = 64;

/** `box` with one thing more in it, changed or, without a value, taken out. Null when it does not fit. */
export function putInBox(box: Record<string, unknown>, key: string, value: unknown): Record<string, unknown> | null {
  const { [key]: _was, ...next } = box;
  if (value !== undefined) next[key] = value;
  try {
    return Object.keys(next).length > KEYS_MOST || JSON.stringify(next).length > BOX_MOST ? null : next;
  } catch {
    return null;
  }
}
