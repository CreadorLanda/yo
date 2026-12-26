/**
 * What one player said in a room, in one numbered line, as a phone remembers
 * it: how far it was heard with nothing missing, the last of it to say it again
 * to whoever lost it, and what came before its turn. Pure.
 */
import type { Said } from './room-packet';

/** The last things said, and the most letters they may take. */
const LOG = { most: 256, size: 64 * 1024 };
/** What waits for something that is missing before it. */
const AHEAD_MOST = 512;

export type Logged = {
  said: Said;
  size: number;
  at: number;
  /** It was for these alone. Only the phone that said it knows. */
  to?: readonly string[];
};

export type Voice = {
  /** A phone begins another line each time its game is opened, with a higher number. */
  life: number;
  /** They said themselves that this is their life, or since when they say that it is an earlier one. */
  sure: boolean;
  doubted: number | null;
  /** The last number that came with nothing missing before it, and the last there is. */
  got: number;
  top: number;
  /**
   * The game was told what was said up to here, wherever `got` went back to since.
   * And the same of the last life before this one that they spoke in themselves:
   * a host that lies can make up as many as it likes.
   */
  told: number;
  past?: { life: number; told: number };
  /** Something was said that the game was not told, and it does not know. */
  untold: boolean;
  log: Logged[];
  size: number;
  ahead: Map<number, Logged>;
  /** Since when something is missing, when it was asked for, and how many times. */
  missing: number | null;
  askedAt: number;
  asks: number;
  /** The last of what came fast. */
  turn: number;
  /** How many times in a row what is theirs added up to something else, and when that was asked for. */
  off: number;
  offAt: number;
  /** When they last said how far they are, by their clock, how far they were heard by then, and how many times they said less. */
  ping: number;
  before: number;
  less: number;
};

/** `was`: the one that this takes the place of. The game does not hear twice what it was told then. */
export const newVoice = (life: number, got = 0, was?: Voice): Voice => ({
  life, sure: false, doubted: null, got, top: got, untold: false,
  told: [was, was?.past].find((x) => x?.life === life)?.told ?? got,
  past: was && (was.life !== life && (was.sure || !was.past) ? { life: was.life, told: was.told } : was.past),
  log: [], size: 0, ahead: new Map(), missing: null, askedAt: -Infinity, asks: 0, turn: 0, off: 0, offAt: -Infinity, ping: -Infinity, before: 0, less: 0,
});

/** The next thing in the line. */
export function remember(v: Voice, x: Logged): void {
  v.got++;
  v.top = Math.max(v.top, v.got);
  v.log.push(x);
  v.size += x.size;
  while (v.log.length > LOG.most || (v.size > LOG.size && v.log.length > 1)) v.size -= v.log.shift()!.size;
}

/** Goes on from after `got`. What was between is not known here. */
export function jump(v: Voice, got: number): void {
  v.got = got;
  v.top = Math.max(v.top, got);
  v.log = [];
  v.size = 0;
  tidy(v);
}

export function keepAhead(v: Voice, n: number, x: Logged): void {
  if (v.ahead.size < AHEAD_MOST) v.ahead.set(n, x);
}
/** Some of it may have come another way. */
export function tidy(v: Voice): void {
  for (const n of v.ahead.keys()) if (n <= v.got) v.ahead.delete(n);
}

/** What is remembered after `got`, or of all that is, and the number of the first of it. */
export function since(v: Voice, got: number, at = -Infinity): { first: number; said: Logged[] } {
  const kept = v.got - v.log.length;
  let from = Math.max(got, kept);
  while (from < v.got && v.log[from - kept].at < at) from++;
  return { first: from + 1, said: v.log.slice(from - kept) };
}
