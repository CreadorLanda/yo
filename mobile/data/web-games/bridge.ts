/**
 * The line between the app and a game in a closed page (#753). It is all a
 * game has: it cannot reach the network, the phone or the page around it, so
 * whatever it wants it asks for here, and what is not in this file it cannot
 * have. The other end is sdk/games. Pure.
 *
 * A game is somebody else's program. Nothing it says is taken as it comes, and
 * one that shouts is not listened to.
 */

import { readProbe, type Probe } from '@/data/web-games/probe';
import type { RoomEvent } from '@/data/web-games/room';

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
  /** How large they like letters. 1 is what is usual. */
  letters: number;
  /** What this app answers and this game was allowed to ask (`Asked`). */
  caps: readonly string[];
  /** There is a chat to send a card to, and this person may write in it. For the games from before `caps`. */
  share: boolean;
  /** What the message that opened the game brought. `room`: friends are at a table, and it goes straight to them. */
  start?: { from?: string; data?: unknown; room?: boolean };
  store: Record<string, unknown>;
};

/** What a game asks for, and is answered with something. */
export type Asked =
  /** `look`: it draws people, and asks what this one looks like. */
  | { what: 'player'; look?: true }
  | { what: 'join' }
  | { what: 'leave' }
  | { what: 'invite' }
  | { what: 'score'; score: number; board?: string }
  | { what: 'scores'; board?: string; scope: 'chat' | 'friends' | 'all'; limit: number };

/** The permission that each of them takes. */
export const NEEDS = {
  player: 'profile.basic', share: 'share', join: 'rooms', leave: 'rooms', invite: 'rooms', score: 'leaderboard', scores: 'leaderboard',
} as const;
type Cap = keyof typeof NEEDS;

/** What a game can ask for here: what is in its manifest, as far as there is something to answer it with. */
export function capsOf({ asks, seats, boards }: { asks: readonly string[]; seats: number; boards: readonly unknown[] }, here: { send: boolean; rooms: boolean }): Cap[] {
  const works: Record<(typeof NEEDS)[Cap], boolean> = { 'profile.basic': true, share: here.send, rooms: here.rooms && seats > 1, leaderboard: boards.length > 0 };
  return (Object.keys(NEEDS) as Cap[]).filter((it) => asks.includes(NEEDS[it]) && works[NEEDS[it]]);
}

export type ToGame =
  | { zwo: 'hello'; hello: Hello }
  | { say: 'pause' | 'resume' }
  /** Only to the mirror: the person went back, and there is something to undo. */
  | { say: 'back' }
  /** The person changed their character while the game was open. */
  | { say: 'look'; look: string }
  | { say: 'theme'; hello: Pick<Hello, 'theme' | 'insets'> & Partial<Pick<Hello, 'letters'>> }
  | { id: number; value: unknown }
  /** One word, for whoever makes the game. */
  | { id: number; error: string }
  | { room: readonly RoomEvent[] };

export type Heard =
  | { type: 'here' }
  | { type: 'painted' }
  | { type: 'alive' }
  | { type: 'haptic'; kind: 'light' | 'firm' | 'win' }
  | { type: 'store'; key: string; value: unknown }
  | { type: 'share'; id: number; card: unknown }
  | ({ type: 'ask'; id: number } & Asked)
  /** Something that no app of this age answers, or that makes no sense. */
  | { type: 'ask'; id: number; what: null }
  /** What it does in the room it is in, which the room reads (room.ts). */
  | { type: 'room'; do: unknown }
  | { type: 'progress'; done: number }
  | { type: 'exit' }
  /** Only from a version that is being tested. */
  | Probe;

const KINDS = ['light', 'firm', 'win'];
const KEY = /^[a-z][\w.-]{0,39}$/i;
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function readAsked(m: Record<string, unknown>): Asked | { what: null } | { what: 'share'; card: unknown } {
  const board = typeof m.board === 'string' && KEY.test(m.board) ? { board: m.board } : m.board === undefined ? {} : null;
  switch (m.what) {
    case 'player':
      return { what: 'player', ...(m.look === true ? { look: true as const } : {}) };
    case 'join':
    case 'leave':
    case 'invite':
      return { what: m.what };
    case 'share':
      return { what: 'share', card: m.card };
    case 'score':
      return board && isNumber(m.score) ? { what: 'score', score: m.score, ...board } : { what: null };
    case 'scores': {
      const scope = m.scope === 'friends' || m.scope === 'all' ? m.scope : 'chat';
      return board ? { what: 'scores', ...board, scope, limit: isNumber(m.limit) ? Math.min(100, Math.max(1, Math.round(m.limit))) : 20 } : { what: null };
    }
  }
  return { what: null };
}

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
      return isNumber(m.id) ? { type: 'share', id: m.id, card: m.card } : null;
    case 'ask': {
      if (!isNumber(m.id)) return null;
      const asked = readAsked(m);
      // The same as when it was the only thing to ask.
      return asked.what === 'share' ? { type: 'share', id: m.id, card: asked.card } : { type: 'ask', id: m.id, ...asked };
    }
    case 'room':
      return Array.isArray(m.do) ? { type: 'room', do: m.do } : null;
    case 'progress':
      return isNumber(m.done) ? { type: 'progress', done: Math.min(1, Math.max(0, m.done)) } : null;
    case 'exit':
      return { type: 'exit' };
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

/** Past this it is not coming. One that says how much it has loaded has this long for each step, and over a slow network a file of a few megabytes is one step. */
export const OPENS_WITHIN = 75_000;
/** However many steps it takes. */
const OPENS_AT_MOST = 15 * 60_000;
/** A game says it is there every second. After this long without a word it has stopped. */
export const SILENT_FOR = 6000;
/** This much at once, and this much a second after that. */
const AT_ONCE = 120;
const A_SECOND = 40;
/** What it does in a room comes with each frame and each time a finger moves, and is counted in there, thing by thing. */
const IN_ROOM = { atOnce: 240, aSecond: 240 };
const ROOM = '{"type":"room"';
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
 * How long a game that asked for a sheet of the app (to send a card, to play
 * with others, to invite), and heard no, waits before it is heard again: twice as
 * long each time. The sheet lies over the way out, and a game could keep it there.
 */
export const restAfter = (refusals: number): number => Math.min(60_000, 1500 * 2 ** (refusals - 1));
/** A game that did not ask for this long after it could is not one of those, and begins again. */
const FORGIVEN = 120_000;
export function restsAfterNo(now: () => number = Date.now) {
  let times = 0;
  let until = -Infinity;
  return {
    mayAsk: () => now() >= until,
    heard(yes: boolean) {
      times = yes ? 0 : now() - until > FORGIVEN ? 1 : times + 1;
      until = yes ? -Infinity : now() + restAfter(times);
    },
  };
}

/** So many at once, and so many a second after that. */
function counter(most: number, more: number, now: () => number) {
  let left = most;
  let at = now();
  return () => {
    const t = now();
    left = Math.min(most, left + ((t - at) / 1000) * more);
    at = t;
    if (left < 1) return false;
    left--;
    return true;
  };
}

export function gameBridge(on: (m: Heard) => void, now: () => number = Date.now, { probed = false, silent = SILENT_FOR, onDropped }: {
  probed?: boolean;
  /** How long without a word is too long. */
  silent?: number;
  /** Something that it did in a room was not heard, so it believes what is not so. */
  onDropped?: () => void;
} = {}) {
  const [most, more] = probed ? [AT_ONCE + PROBED, A_SECOND + PROBED] : [AT_ONCE, A_SECOND];
  const words = counter(most, more, now);
  const moves = counter(IN_ROOM.atOnce, IN_ROOM.aSecond, now);
  let begun = now();
  let opened = begun;
  let loaded = 0;
  /** Its last word, from the first picture on. */
  let last: number | null = null;
  let paused: number | null = null;
  return {
    /** It is opened, or opened anew. */
    open() {
      begun = opened = now();
      loaded = 0;
      last = null;
      if (paused !== null) paused = begun;
    },
    /** Text, as it came. It is counted and measured before anything is made of it. */
    hear(raw: unknown) {
      const inRoom = typeof raw === 'string' && raw.startsWith(ROOM);
      if (!(inRoom ? moves() : words())) {
        if (inRoom) onDropped?.();
        return;
      }
      const m = readHeard(parsed(raw));
      if (!m) {
        if (inRoom) onDropped?.();
        return;
      }
      const at = now();
      if (last !== null || m.type === 'painted') last = at;
      // It is on its way, slowly.
      if (m.type === 'progress' && m.done > loaded && at - opened < OPENS_AT_MOST) {
        loaded = m.done;
        begun = at;
      }
      on(m);
    },
    /** `late`: its first picture never came. `stuck`: it came, and then nothing was said for too long. */
    trouble(): 'late' | 'stuck' | null {
      if (paused !== null) return null;
      if (last === null) return now() - begun > OPENS_WITHIN ? 'late' : null;
      return now() - last > silent ? 'stuck' : null;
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

/**
 * What happened in a room since the last frame, for one message. Of a value that
 * changed more than once only the last goes, unless something was said between.
 */
export function joinEvents(events: readonly RoomEvent[]): RoomEvent[] {
  const out: RoomEvent[] = [];
  const later = new Set<string>();
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e[0] === 'set' || e[0] === 'mine') {
      const name = e[0] === 'set' ? `s ${e[1]}` : `o ${e[1]} ${e[2]}`;
      if (later.has(name)) continue;
      later.add(name);
    } else later.clear();
    out.push(e);
  }
  return out.reverse();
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
