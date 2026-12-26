import type { Does, Thing } from '../../../world/src/format.ts';
import { heightOf } from '../../../world/src/land.ts';
import { spin, turned } from '../../../world/src/physics/index.ts';
import type { V3 } from '../../../world/src/piece.ts';
import { flies, PACE } from '../../../world/src/walk.ts';
import { poseOf, sizeOf, type Space } from './space.ts';

/**
 * Where a person gets to, worked out from the numbers of the kit: how high and how far a jump goes, what is thrown by a
 * spring, where a ladder leads. It is asked by whoever builds, long before anybody tries it.
 */

const { atan2, cos, hypot, max, min, PI, sin } = Math;
/** Nobody jumps from the very edge each time. */
const EASY = 0.94;
const STANDS = cos((PACE.steep * PI) / 180);
/** Above their feet, how high a person still touches what is taken. */
const BODY = 1.5;
const SIDES = 20;

/** With `open(file, { hands: true })` people catch the edge of what they just missed, and so get this much higher. */
const HANDS = 1.3;
let extra = 0;
/** Whether the game that this world is for has it. Its script says so, and not the world. */
export function hangs(yes: boolean): boolean {
  const was = extra;
  extra = yes ? HANDS : 0;
  return was !== extra;
}

/** How far a person goes along the ground in a jump that ends `up` metres above where it began. Null when it does not get there. */
export function jumps(up: number, high: number = PACE.jump): number | null {
  // An edge that is a hand higher than the jump is still stepped onto.
  const s = flies(high, up > high && up <= high + 0.12 ? high : up);
  return s === null ? null : s * PACE.run * EASY;
}

/** What is missing for a jump: metres along the ground, and metres up. */
export type Lacks = { far: number; up: number };
/** The same, with where one would jump from and to. */
export type Hop = Lacks & { from: V3; to: V3 };
export const isThere = (l: Lacks | null | undefined): boolean => !!l && !l.far && !l.up;
const much = (l: Lacks) => l.far + l.up * 2;

/** Whether a jump from one place to another gets there, and what is missing if not. */
export function lacks(from: V3, to: V3, high: number = PACE.jump): Lacks {
  const rise = to[1] - from[1];
  // Hands catch an edge while one is falling past it, so the feet need not get as high as the place.
  const up = rise > 0 ? max(0, rise - extra) : rise;
  const gap = hypot(to[0] - from[0], to[2] - from[2]);
  const can = jumps(up, high);
  if (can === null) return { up: up - high, far: max(0, gap - jumps(high, high)!) };
  return { up: 0, far: max(0, gap - can) };
}
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** The best of all the jumps from one of these places to one of those. It stops at the first that gets there, unless the shortest is wanted. */
function best(from: readonly V3[], to: readonly V3[], high: number, shortest = false): Hop | null {
  let it: Hop | null = null;
  let gap = Infinity;
  for (const a of from)
    for (const b of to) {
      const l = lacks(a, b, high);
      const d = hypot(b[0] - a[0], b[2] - a[2]);
      if (it && (much(l) > much(it) || (much(l) === much(it) && d >= gap))) continue;
      [it, gap] = [{ ...l, from: a, to: b }, d];
      if (!shortest && isThere(it)) return it;
    }
  return it;
}

/** The edge of what can be stood on, seen from above, and its middle; and how high whoever stands there jumps. */
export type Top = { edge: readonly V3[]; middle: V3; r: number; high: number };

/** The places that somebody can stand on a thing, where it was put. Null when there are none. */
export function topOf(space: Space, t: Thing): Top | null {
  const made = space.shapes.of(t);
  if (!made?.solid.length || t.ghost || t.guide) return null;
  const [sx, sy, sz] = sizeOf(t);
  const [w, , d] = space.shapes.pieces[t.piece].size;
  const q = turned(t.turn ?? 0, t.tilt);
  const over = t.at[1] + made.top * sy + 0.6;
  const on = (x: number, z: number): V3 | null => {
    const p = spin(q, { x: x * sx, y: 0, z: z * sz });
    const hit = space.under(t.at[0] + p.x, t.at[2] + p.z, over);
    return hit?.id === t.id && hit.way[1] >= STANDS ? hit.at : null;
  };
  // The middle of some things is a post, or a hole: then the nearest place beside it.
  let middle: V3 | null = null;
  let mx = 0;
  let mz = 0;
  for (const [x, z] of [[0, 0], [w * 0.22, 0], [-w * 0.22, 0], [0, d * 0.22], [0, -d * 0.22]]) {
    middle = on(x, z);
    [mx, mz] = [x, z];
    if (middle) break;
  }
  if (!middle) return null;
  const edge: V3[] = [];
  let r = 0;
  const reach = hypot(w, d) / 2 + 0.3;
  for (let k = 0; k < SIDES; k++) {
    const a = (k / SIDES) * 2 * PI;
    let [near, far, last] = [0, reach, middle];
    // As far as it goes on: first in strides, and then by halves.
    for (let n = 1; n <= 5; n++) {
      const u = (reach * n) / 5;
      const y = on(mx + sin(a) * u, mz + cos(a) * u);
      if (!y) {
        far = u;
        break;
      }
      [near, last] = [u, y];
    }
    for (let n = 0; n < 5; n++) {
      const u = (near + far) / 2;
      const y = on(mx + sin(a) * u, mz + cos(a) * u);
      if (y) [near, last] = [u, y];
      else far = u;
    }
    edge.push(last);
    r = max(r, hypot(last[0] - middle[0], last[2] - middle[2]));
  }
  return { edge, middle, r, high: throws(space.shapes.does(t)) };
}
/** How high whoever steps on it goes. */
function throws({ bounce, push }: Does): number {
  const blown = push && push.by[1] > 0.5 && push.by[1] > hypot(push.by[0], push.by[2]) ? push.by[1] * 0.55 : 0;
  return max(PACE.jump, bounce?.high ?? 0, blown);
}
const STAYS: readonly V3[] = [[0, 0, 0]];
/** Where a thing that goes and comes is, from where it was put: at the ends of its way and in the middle. */
function ways(space: Space, t: Thing): readonly V3[] {
  const { move } = space.shapes.does(t);
  if (!move) return STAYS;
  const by = spin(turned(t.turn ?? 0), { x: move.by[0], y: move.by[1], z: move.by[2] });
  return [0, 0.5, 1].map((u) => [by.x * u, by.y * u, by.z * u]);
}
const over = (at: readonly V3[], by: readonly V3[]): readonly V3[] => (by === STAYS ? at : by.flatMap((v) => at.map((p) => add(p, v))));

/** From one thing to another, at the best moment of both. Null when one of them cannot be stood on. */
export function hop(space: Space, a: Thing, b: Thing, from = topOf(space, a), to = topOf(space, b)): Hop | null {
  return from && to && best(over([from.middle, ...from.edge], ways(space, a)), over(to.edge, ways(space, b)), from.high, true);
}

/** What people want to get to. */
export const isGoal = (does: Does): boolean => !!(does.take || does.check || does.finish || does.button || does.send);
/** Trees and what grows are no way to anywhere, and there are thousands of them. */
const GROWS = /^(tree|bush|plant|flower|grass)\./;

/** It leads somewhere else, for whoever comes to its foot. */
const isWay = (does: Does) => !!(does.climbs || does.send);

/** Somewhere that a person stands: a thing, wherever it goes, or one place. */
type Stood = { at: readonly V3[]; middle: V3; r: number; low: number; top: number; high: number };
type Open = { t: Thing; does: Does; low: number; top: number; r: number };

const BESIDE = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const;

/**
 * All that somebody gets to from where people begin. `run` works it out a little at a time, so that whoever builds never
 * waits for it; for a world that changed there is a new one.
 */
export class Reach {
  /** Things that are got to. */
  readonly there = new Set<string>();
  /** For the others, the jump where the least is missing. */
  readonly lacks = new Map<string, Hop>();
  private readonly stood: Stood[] = [];
  private readonly queue: Stood[] = [];
  private readonly open = new Map<string, Open>();
  private readonly tops = new Map<string, Top | null>();
  /** Points of the ground about a metre apart, how high they are, and whether they are walked to. */
  private walked = new Uint8Array(0);
  private heights = new Float32Array(0);
  private n = 0;
  private unit = 1;
  private readonly named: Map<string, Thing>;

  constructor(private readonly space: Space) {
    this.named = new Map(space.doc.things.filter((t) => t.name).map((t) => [t.name!, t]));
  }

  private top(t: Thing): Top | null {
    let it = this.tops.get(t.id);
    if (it === undefined) this.tops.set(t.id, (it = topOf(this.space, t)));
    return it;
  }
  private missed(id: string, l: Hop | null) {
    const had = this.lacks.get(id);
    if (l && (!had || much(l) < much(had))) this.lacks.set(id, l);
  }

  // ---- the ground

  private lay() {
    const s = this.space.surface;
    if (!s) return;
    this.unit = max(1, s.side / 320);
    this.n = Math.floor(s.side / this.unit) + 1;
    this.walked = new Uint8Array(this.n * this.n);
    this.heights = Float32Array.from(this.walked, (_, k) => heightOf(s, (k % this.n) * this.unit - s.side / 2, Math.floor(k / this.n) * this.unit - s.side / 2));
  }
  private point(x: number, z: number): number {
    const half = ((this.n - 1) * this.unit) / 2;
    const [i, j] = [Math.round((x + half) / this.unit), Math.round((z + half) / this.unit)];
    return i < 0 || j < 0 || i >= this.n || j >= this.n ? -1 : j * this.n + i;
  }
  /** Everywhere that is walked to from there: down any drop, up a step or a jump, and up what is not too steep. Whether any of it is new. */
  private walk(from: number): boolean {
    const { walked, heights: h, n, unit } = this;
    if (from < 0 || walked[from]) return false;
    const water = this.space.land?.water ?? -Infinity;
    const next = [from];
    walked[from] = 1;
    while (next.length) {
      const at = next.pop()!;
      const [i, j] = [at % n, Math.floor(at / n)];
      for (const [a, b] of BESIDE) {
        const [p, q] = [i + a, j + b];
        const k = q * n + p;
        if (p < 0 || q < 0 || p >= n || q >= n || walked[k]) continue;
        // Whoever is in the water swims at its top, whatever is below.
        const up = h[k] - max(h[at], water);
        if (up > 0.35 && atan2(up, hypot(a, b) * unit) * (180 / PI) > PACE.steep && up > PACE.jump * 0.85) continue;
        walked[k] = 1;
        next.push(k);
      }
    }
    return true;
  }
  /** The best jump from the ground around a place to one of these places. */
  private fromGround(to: readonly V3[]): Hop | null {
    if (!this.n) return null;
    const water = this.space.land?.water ?? -Infinity;
    const half = ((this.n - 1) * this.unit) / 2;
    let it: Hop | null = null;
    for (const p of to)
      for (const d of [0, 1, 2, 3.5, 5])
        for (const [a, b] of d ? BESIDE : [[0, 0]]) {
          const k = this.point(p[0] + a * d, p[2] + b * d);
          if (k < 0 || !this.walked[k]) continue;
          // Out of the water nobody jumps: they only climb out of it.
          const wet = this.heights[k] < water - 0.9;
          const from: V3 = [(k % this.n) * this.unit - half, wet ? water - 1.2 : this.heights[k], Math.floor(k / this.n) * this.unit - half];
          // Right under it, one also stands right beside it.
          const l = d ? lacks(from, p) : lacks([p[0], from[1], p[2]], p);
          if (!it || much(l) < much(it)) it = { ...l, from, to: p };
          if (isThere(it)) return it;
        }
    return it;
  }

  // ---- from one thing to the next

  private stand(at: V3) {
    this.walk(this.point(at[0], at[2]));
    this.queue.push({ at: [at], middle: at, r: 0, low: at[1], top: at[1], high: PACE.jump });
  }
  private arrive({ t, does }: Open) {
    const { space } = this;
    this.open.delete(t.id);
    this.there.add(t.id);
    this.lacks.delete(t.id);
    // What is climbed or gone through is reached at its foot, and nobody is on top of it for that.
    const top = isWay(does) ? null : this.top(t);
    const by = ways(space, t);
    if (top) {
      const at = over([top.middle, ...top.edge], by);
      const [low, high] = [min(...at.map((p) => p[1])), max(...at.map((p) => p[1]))];
      this.queue.push({ at, middle: top.middle, r: top.r + max(...by.map((v) => hypot(v[0], v[2]))), low, top: high, high: top.high });
    }
    if (does.climbs) this.stand(this.spot(t, 'top') ?? add(t.at, [0, space.shapes.of(t)!.top * sizeOf(t)[1], 0]));
    const to = does.send && this.named.get(does.send.to);
    if (to) this.stand(to.at);
  }
  private spot(t: Thing, name: string): V3 | null {
    const s = this.space.shapes.of(t)?.spots?.[name];
    if (!s) return null;
    const [sx, sy, sz] = sizeOf(t);
    const p = spin(poseOf(t).q, { x: s.at[0] * sx, y: s.at[1] * sy, z: s.at[2] * sz });
    return add(t.at, [p.x, p.y, p.z]);
  }
  /** The places of a thing that a jump has to end at: its edge, or the foot of what is climbed or gone through. */
  private goalsOf({ t, does, low }: Open): readonly V3[] {
    if (isWay(does)) return [[t.at[0], low, t.at[2]]];
    const top = this.top(t);
    return top ? over(top.edge, ways(this.space, t)) : [];
  }

  *run(): Generator<void, void> {
    const { space, open, queue } = this;
    const { doc, shapes } = space;
    this.lay();
    yield;
    for (const t of doc.things) {
      const made = shapes.of(t);
      const does = shapes.does(t);
      if (t.guide || !made || (!isWay(does) && (!made.solid.length || t.ghost || does.take || GROWS.test(t.piece)))) continue;
      const [sx, sy, sz] = sizeOf(t);
      const [w, , d] = shapes.pieces[t.piece].size;
      const by = ways(space, t);
      const rises = by.map((v) => v[1]);
      open.set(t.id, { t, does, low: t.at[1] + made.low * sy + min(...rises), top: t.at[1] + made.top * sy + max(...rises), r: hypot(w * sx, d * sz) / 2 + max(...by.map((v) => hypot(v[0], v[2]))) });
    }
    for (const s of doc.starts) this.stand(s.at);
    if (!doc.starts.length) this.stand([0, space.under(0, 0)?.at[1] ?? 0, 0]);

    // What is reached from the ground, and then from one thing to the next, for as long as there is somewhere new.
    for (let grew = true; grew; ) {
      grew = false;
      let n = 0;
      for (const it of [...open.values()]) {
        if (++n % 16 === 0) yield;
        const ground = space.height(it.t.at[0], it.t.at[2]);
        // Far over anybody's head there is nothing to work out.
        if (ground === null || it.low - ground > PACE.jump + 8) continue;
        const l = this.fromGround(this.goalsOf(it));
        if (isThere(l)) this.arrive(it);
        else this.missed(it.t.id, l);
      }
      while (queue.length) {
        const from = queue.pop()!;
        this.stood.push(from);
        yield;
        // Whoever falls or jumps off lands on ground that may be new.
        for (const p of from.at)
          for (const [a, b] of BESIDE)
            for (const d of [0.8, 3]) {
              const k = this.point(p[0] + a * d, p[2] + b * d);
              if (k >= 0 && !this.walked[k] && this.heights[k] <= p[1] + from.high && this.walk(k)) grew = true;
            }
        const furthest = jumps(-25, from.high)! + from.r;
        for (const it of [...open.values()]) {
          if (hypot(it.t.at[0] - from.middle[0], it.t.at[2] - from.middle[2]) - it.r > furthest) continue;
          if (it.low > from.top + from.high + 3) continue;
          const l = best(from.at, this.goalsOf(it), from.high);
          if (isThere(l)) this.arrive(it);
          else this.missed(it.t.id, l);
        }
      }
    }

    // And what is wanted, beside, over and under wherever somebody can be.
    let n = 0;
    for (const t of doc.things) {
      if (t.guide || this.there.has(t.id) || !isGoal(shapes.does(t))) continue;
      if (++n % 40 === 0) yield;
      const at = over([[t.at[0], t.at[1] - BODY, t.at[2]]], ways(space, t));
      let l = this.fromGround(at);
      for (const from of this.stood) {
        if (isThere(l)) break;
        if (hypot(t.at[0] - from.middle[0], t.at[2] - from.middle[2]) > from.r + 40) continue;
        const other = best(from.at, at, from.high);
        if (other && (!l || much(other) < much(l))) l = other;
      }
      if (isThere(l)) {
        this.there.add(t.id);
        this.lacks.delete(t.id);
      } else this.lacks.set(t.id, l ?? { far: 0, up: 0, from: t.at, to: t.at });
    }
  }
}
