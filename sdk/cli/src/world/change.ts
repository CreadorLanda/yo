import type { Land, Rules, Sky, Thing, WorldFile } from '../../../world/src/format.ts';
import type { V3 } from '../../../world/src/piece.ts';

/**
 * What is different between one world and another, a piece at a time. Everything that
 * is done in the editor becomes some of these, so that all of it can be undone, and
 * so does what somebody else wrote in the file.
 */

export type Start = { at: V3; turn: number };
/** What a world has beside its ground and its things. */
export type Rest = { name: string; sky: Sky; starts: readonly Start[]; rules?: Rules };
/** Points of the ground, from the first column and row to the last ones, both inside. */
export type Rect = readonly [i0: number, j0: number, i1: number, j1: number];

export type Change =
  /** `at`: its place in the list, for the file to have the same order when it comes back. */
  | { what: 'thing'; id: string; at: number; was: Thing | null; is: Thing | null }
  | { what: 'rest'; was: Partial<Rest>; is: Partial<Rest> }
  | { what: 'land'; was: Land | null; is: Land | null }
  /** In centimetres, as in the file. */
  | { what: 'heights'; rect: Rect; was: Int16Array; is: Int16Array }
  | { what: 'paint'; rect: Rect; was: Uint8Array; is: Uint8Array };

/** The same, whatever the order of the fields, and with what is not said being nothing. */
export function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (ArrayBuffer.isView(a) || ArrayBuffer.isView(b)) {
    const [x, y] = [a as Uint8Array, b as Uint8Array];
    if (x.length !== y.length) return false;
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
    return true;
  }
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => same(v, b[i]));
  const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>];
  for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (!same(x[k], y[k])) return false;
  return true;
}

const cm = (h: number) => Math.max(-32768, Math.min(32767, Math.round(h * 100)));
export const pointsOf = ([i0, j0, i1, j1]: Rect): number => (i1 - i0 + 1) * (j1 - j0 + 1);
export const whole = (land: Land): Rect => [0, 0, land.cells, land.cells];

/** A piece of the ground, as it is kept in a step. */
export function cutOut(land: Land, what: 'heights' | 'paint', rect: Rect): Int16Array | Uint8Array {
  const [i0, j0, i1] = rect;
  const [wide, n] = [i1 - i0 + 1, land.cells + 1];
  const out = what === 'heights' ? new Int16Array(pointsOf(rect)) : new Uint8Array(pointsOf(rect));
  for (let k = 0; k < out.length; k++) {
    const at = (j0 + Math.floor(k / wide)) * n + i0 + (k % wide);
    out[k] = what === 'heights' ? cm(land.heights[at]) : land.paint[at];
  }
  return out;
}
export function putIn(land: Land, what: 'heights' | 'paint', rect: Rect, from: Int16Array | Uint8Array): void {
  const [i0, j0, i1] = rect;
  const [wide, n] = [i1 - i0 + 1, land.cells + 1];
  for (let k = 0; k < from.length; k++) {
    const at = (j0 + Math.floor(k / wide)) * n + i0 + (k % wide);
    if (what === 'heights') land.heights[at] = from[k] / 100;
    else land.paint[at] = from[k];
  }
}
/** The smallest piece of the ground where two of them differ. */
export function differs(land: Land, what: 'heights' | 'paint', was: Float32Array | Uint8Array, within: Rect = whole(land)): Rect | null {
  const n = land.cells + 1;
  const now = land[what];
  let [i0, j0, i1, j1] = [n, n, -1, -1];
  for (let j = within[1]; j <= within[3]; j++)
    for (let i = within[0]; i <= within[2]; i++) {
      const at = j * n + i;
      if (what === 'heights' ? cm(now[at]) === cm(was[at]) : now[at] === was[at]) continue;
      [i0, j0, i1, j1] = [Math.min(i0, i), Math.min(j0, j), Math.max(i1, i), Math.max(j1, j)];
    }
  return i1 < 0 ? null : [i0, j0, i1, j1];
}

/** The two have the same points, so that one can become the other a piece at a time. */
const fits = (a: Land, b: Land) => a.side === b.side && a.cells === b.cells;

function groundBetween(a: Land | null, b: Land | null): Change[] {
  if (a === b || (!a && !b)) return [];
  if (!a || !b || !fits(a, b)) return [{ what: 'land', was: a, is: b }];
  const out: Change[] = [];
  // The points stay where they are, and only what is around them is another one.
  if (a.water !== b.water || a.beyond !== b.beyond) out.push({ what: 'land', was: a, is: { ...b, heights: a.heights, paint: a.paint } });
  for (const what of ['heights', 'paint'] as const) {
    const rect = differs(b, what, a[what]);
    if (rect) out.push({ what, rect, was: cutOut(a, what, rect), is: cutOut(b, what, rect) } as Change);
  }
  return out;
}

function thingsBetween(a: readonly Thing[], b: readonly Thing[]): Change[] {
  const out: Change[] = [];
  const stay = new Set(b.map((t) => t.id));
  const now: Thing[] = [];
  // From the last one back, so that each place is right when it is its turn.
  for (let i = a.length - 1; i >= 0; i--) {
    if (stay.has(a[i].id)) now.push(a[i]);
    else out.push({ what: 'thing', id: a[i].id, at: i, was: a[i], is: null });
  }
  now.reverse();
  const where = new Set(now.map((t) => t.id));
  b.forEach((t, i) => {
    if (now[i]?.id !== t.id) {
      if (where.has(t.id)) {
        const from = now.findIndex((n) => n.id === t.id);
        const [it] = now.splice(from, 1);
        out.push({ what: 'thing', id: it.id, at: from, was: it, is: null });
      }
      out.push({ what: 'thing', id: t.id, at: i, was: null, is: t });
      now.splice(i, 0, t);
    } else if (!same(now[i], t)) {
      out.push({ what: 'thing', id: t.id, at: i, was: now[i], is: t });
      now[i] = t;
    }
  });
  return out;
}

const REST = ['name', 'sky', 'starts', 'rules'] as const;
/** What has to be done to `a` for it to be `b`, in this order. */
export function between(a: WorldFile, b: WorldFile): Change[] {
  const out = groundBetween(a.land, b.land);
  const [was, is]: [Partial<Rest>, Partial<Rest>] = [{}, {}];
  for (const k of REST) if (!same(a[k], b[k])) Object.assign(was, { [k]: a[k] }) && Object.assign(is, { [k]: b[k] });
  if (Object.keys(is).length) out.push({ what: 'rest', was, is });
  return [...out, ...thingsBetween(a.things, b.things)];
}

const FIELDS = ['piece', 'at', 'turn', 'tilt', 'size', 'color', 'name', 'tags', 'with', 'does', 'still', 'ghost', 'guide', 'group', 'locked'] as const satisfies (keyof Thing)[];

/**
 * Two people changed the same world, each from `base`: what each one did stays, and where both did something to the same
 * field of the same thing, it is as in `mine`. What one took away and the other changed is still there.
 */
export function merged(base: WorldFile, mine: WorldFile, theirs: WorldFile): WorldFile {
  const pick = <T>(b: T, m: T, t: T): T => (same(m, b) ? t : m);
  const [B, M] = [new Map(base.things.map((t) => [t.id, t])), new Map(mine.things.map((t) => [t.id, t]))];
  const both = (b: Thing | undefined, m: Thing, t: Thing): Thing => {
    if (same(m, t) || same(m, b)) return t;
    if (same(t, b)) return m;
    const out: Record<string, unknown> = { id: m.id };
    for (const k of FIELDS) {
      const v = pick<unknown>(b?.[k], m[k], t[k]);
      if (v !== undefined) out[k] = v;
    }
    return out as unknown as Thing;
  };
  const things: Thing[] = [];
  const seen = new Set<string>();
  for (const t of theirs.things) {
    seen.add(t.id);
    const [b, m] = [B.get(t.id), M.get(t.id)];
    if (m) things.push(both(b, m, t));
    // Taken away here: it stays away, unless it was changed there.
    else if (!b || !same(b, t)) things.push(t);
  }
  for (const m of mine.things) {
    if (seen.has(m.id)) continue;
    const b = B.get(m.id);
    if (!b || !same(b, m)) things.push(m);
  }
  let land = pick(base.land, mine.land, theirs.land);
  const [b, m, t] = [base.land, mine.land, theirs.land];
  if (b && m && t && fits(b, m) && fits(b, t)) {
    land = { side: t.side, cells: t.cells, water: pick(b.water, m.water, t.water), beyond: pick(b.beyond, m.beyond, t.beyond), heights: t.heights.slice(), paint: t.paint.slice() };
    for (let i = 0; i < land.paint.length; i++) {
      if (cm(m.heights[i]) !== cm(b.heights[i])) land.heights[i] = m.heights[i];
      if (m.paint[i] !== b.paint[i]) land.paint[i] = m.paint[i];
    }
  }
  const rules: Record<string, unknown> = {};
  for (const k of new Set([...Object.keys(mine.rules ?? {}), ...Object.keys(theirs.rules ?? {})]) as Set<keyof Rules>) {
    const v = pick<unknown>(base.rules?.[k], mine.rules?.[k], theirs.rules?.[k]);
    if (v !== undefined) rules[k] = v;
  }
  return { ...(Object.keys(rules).length ? { rules: rules as Rules } : {}), name: pick(base.name, mine.name, theirs.name), sky: pick(base.sky, mine.sky, theirs.sky), starts: pick(base.starts, mine.starts, theirs.starts), land, things };
}
