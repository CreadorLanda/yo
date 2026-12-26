// Two people, the same five plays, one try each and one after the other. All that
// a duel is fits in one value of the room, so whoever arrives, comes back or only
// watches has all of it, and it goes on whoever leaves.
export const PLAYS = 5;
/** What one play is worth at most: the caps of its goal. */
const MOST = 3;
/** Aiming, in all of a try, in seconds. It hurries nobody, and is only seen when little is left. */
export const AIMS = 30;
export const SEEN = 10;
/** A try that nobody ends, because the phone of whoever shoots is in a pocket, is ended by the other one after this long. */
export const HELD = 75;
/** Neither the ones that teach nor the ones that take many tries. */
const FROM = 2,
  TO = 14;

export type Duel = {
  /** Which one this is, of the ones played in this room. */
  k: number;
  ids: [string, string];
  plays: number[];
  /** What each try got, in order. As many as there are, so many were played. */
  got: number[];
};
type Side = 0 | 1;

/** Whoever began the last one is second in this one. */
export const sideAt = (d: Duel, n = d.got.length): Side => ((n + d.k) % 2) as Side;
export const over = (d: Duel) => d.got.length >= PLAYS * 2;
/** The one whose turn it is, or nobody once it is over. */
export const turnOf = (d: Duel) => (over(d) ? null : d.ids[sideAt(d)]);
/** The number of the play that is on. */
export const playOf = (d: Duel) => d.plays[Math.min(PLAYS - 1, d.got.length >> 1)];
/** What each try of one side got, the ones to come left out. */
export const triesOf = (d: Duel, side: Side) => d.got.filter((_, n) => sideAt(d, n) === side);
export const capsOf = (d: Duel, side: Side) => triesOf(d, side).reduce((a, b) => a + b, 0);
/** The side that won, or null when nobody did. */
export const winner = (d: Duel): Side | null => {
  const [a, b] = [capsOf(d, 0), capsOf(d, 1)];
  return a === b ? null : a > b ? 0 : 1;
};
/** One number for this try, that no other try in this room has. */
export const tryNo = (d: Duel) => d.k * PLAYS * 2 + d.got.length;

/** What is left to aim, as it is shown: nothing for as long as there is no hurry. */
export const clockOf = (aimed: number): number | null => {
  const left = Math.ceil(AIMS - aimed);
  return left > SEEN ? null : Math.max(0, left);
};

/** Five plays, from the easier to the harder. `luck` gives numbers from 0 up to 1, the same on every phone. */
export function choose(luck: () => number): number[] {
  const all = Array.from({ length: TO - FROM + 1 }, (_, i) => FROM + i);
  return Array.from({ length: PLAYS }, () => all.splice(Math.floor(luck() * all.length), 1)[0]).sort((a, b) => a - b);
}

export const start = (ids: [string, string], k: number, luck: () => number): Duel => ({ k, ids, plays: choose(luck), got: [] });
export const played = (d: Duel, caps: number): Duel => ({ ...d, got: [...d.got, caps] });

/** Somebody else sat down in the place of whoever left, and goes on with what that side has. Null when nothing changes. */
export function seated(d: Duel, players: readonly string[]): Duel | null {
  const gone = d.ids.findIndex((id) => !players.includes(id)),
    fresh = players.find((id) => !d.ids.includes(id));
  if (gone < 0 || !fresh || over(d)) return null;
  const ids: Duel['ids'] = [...d.ids];
  ids[gone] = fresh;
  return { ...d, ids };
}

/** What another phone says that the duel is. Null when it is none. */
export function read(raw: unknown): Duel | null {
  const d = raw as Partial<Duel> | null | undefined,
    whole = (v: unknown, least: number, most: number) => Number.isInteger(v) && (v as number) >= least && (v as number) <= most;
  if (!d || !whole(d.k, 0, 1e6) || !Array.isArray(d.ids) || d.ids.length !== 2 || !d.ids.every((id) => typeof id === 'string')) return null;
  if (!Array.isArray(d.plays) || d.plays.length !== PLAYS || !d.plays.every((n) => whole(n, FROM, TO))) return null;
  if (!Array.isArray(d.got) || d.got.length > PLAYS * 2 || !d.got.every((n) => whole(n, 0, MOST))) return null;
  return { k: d.k!, ids: [...d.ids] as Duel['ids'], plays: [...d.plays], got: [...d.got] };
}
