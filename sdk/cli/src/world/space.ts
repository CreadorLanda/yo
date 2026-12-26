import { together } from '../../../world/src/does.ts';
import type { Does, Land, Thing } from '../../../world/src/format.ts';
import { heightOf, resurface, surface, type Surface3 } from '../../../world/src/land.ts';
import { Physics, SOLID, spin, STILL, turned, type Pose } from '../../../world/src/physics/index.ts';
import type { Made, Piece, V3 } from '../../../world/src/piece.ts';
import { standsOf } from '../../../world/src/stands.ts';
import type { Doc } from './doc.ts';

export type Pieces = Readonly<Record<string, Piece>>;
/** What a line met: the thing, or the ground, and which way it faces there. */
export type Hit = { at: V3; way: V3; id: string | null; far: number };

export const sizeOf = (t: Thing): V3 => (typeof t.size === 'number' ? [t.size, t.size, t.size] : (t.size ?? [1, 1, 1]));
export const poseOf = (t: Pick<Thing, 'at' | 'turn' | 'tilt'>): Pose => ({ x: t.at[0], y: t.at[1], z: t.at[2], q: turned(t.turn ?? 0, t.tilt) });

/** A piece with its options, made once: what can be touched of it does not depend on where it is. */
export class Shapes {
  private readonly all = new Map<string, Made & { top: number; low: number }>();
  constructor(readonly pieces: Pieces) {}
  of(t: Thing): (Made & { top: number; low: number }) | null {
    const piece = this.pieces[t.piece];
    if (!piece) return null;
    const key = `${t.piece}|${t.with ? JSON.stringify(t.with) : ''}`;
    let it = this.all.get(key);
    if (!it) this.all.set(key, (it = { ...piece.make(t.with ?? {}, 0), ...spanOf(piece, t) }));
    return it;
  }
  does(t: Thing): Does {
    return together(this.pieces[t.piece]?.does, t.does);
  }
}
/** The lowest and the highest place of a piece, as it comes. */
function spanOf(piece: Piece, t: Thing): { top: number; low: number } {
  let [top, low] = [-Infinity, Infinity];
  for (const p of piece.make(t.with ?? {}, 0).parts) {
    const at = p.shape.getAttribute('position');
    for (let i = 0; i < at.count; i++) [top, low] = [Math.max(top, at.getY(i)), Math.min(low, at.getY(i))];
  }
  return Number.isFinite(top) ? { top, low } : { top: piece.size[1], low: 0 };
}

const DOWN = { x: 0, y: -1, z: 0 };
const SKY = 600;

/**
 * What is solid in a world that is being made, asked of the same physics that the game has: what stands on what, what is in
 * the way of what, how high the ground is. It hears what changes in the world, and looks at it when it is next asked.
 */
export class Space {
  private readonly bodies = new Map<string, number>();
  private readonly ids = new Map<number, string>();
  private readonly stale = new Set<string>();
  private ground = -1;
  private staleGround = true;
  private fresh = false;
  private held: ReadonlySet<string> = new Set();
  private readonly end: () => void;

  private constructor(
    private readonly physics: Physics,
    readonly doc: Doc,
    readonly shapes: Shapes,
  ) {
    for (const t of doc.things) this.stale.add(t.id);
    this.end = doc.hear((news) => {
      for (const id of news.things) this.stale.add(id);
      // What the ground is between its points follows its points, also where nobody draws it.
      if (news.ground && doc.land) resurface(doc.land, news.ground);
      if (news.ground || news.land) this.staleGround = true;
    });
  }
  static async open(doc: Doc, shapes: Shapes): Promise<Space> {
    return new Space(await Physics.open(), doc, shapes);
  }
  close(): void {
    this.end();
  }

  get land(): Land | null {
    return this.doc.land;
  }
  get surface(): Surface3 | null {
    return this.doc.land && surface(this.doc.land);
  }
  /** How high the ground itself is, with nothing on it. */
  height(x: number, z: number): number | null {
    const s = this.surface;
    return s ? heightOf(s, x, z) : null;
  }

  private look(): Physics {
    const { physics } = this;
    if (this.staleGround) {
      this.staleGround = false;
      if (this.ground >= 0) physics.drop(this.ground);
      const s = this.surface;
      this.ground = s ? physics.land(s.side, s.cells, s.heights) : -1;
      this.fresh = true;
    }
    if (this.stale.size) {
      for (const id of this.stale) this.build(id);
      this.stale.clear();
      this.fresh = true;
    }
    // What was put is found only after a step.
    if (this.fresh) physics.step();
    this.fresh = false;
    return physics;
  }
  private build(id: string) {
    const { physics, bodies, ids } = this;
    const was = bodies.get(id);
    if (was !== undefined) {
      physics.drop(was);
      bodies.delete(id);
      ids.delete(was);
    }
    const t = this.doc.thing(id);
    const made = t && this.shapes.of(t);
    // What is taken or only gone through holds nobody and nothing.
    if (!t || !made?.solid.length || t.ghost || t.guide || this.shapes.does(t).take) return;
    const at = poseOf(t);
    const body = physics.body('still', at, at.q);
    for (const s of made.solid) physics.part(body, STILL, s, sizeOf(t));
    bodies.set(id, body);
    ids.set(body, id);
    if (this.held.has(id)) physics.there(body, false);
  }
  /** These are in somebody's hand: nothing stands on them, and they are in the way of nothing. */
  hold(ids: ReadonlySet<string>): void {
    const physics = this.look();
    for (const id of this.held) if (!ids.has(id) && this.bodies.has(id)) physics.there(this.bodies.get(id)!, true);
    for (const id of ids) if (this.bodies.has(id)) physics.there(this.bodies.get(id)!, false);
    this.held = ids;
    this.fresh = true;
  }

  /** The first solid thing on a line. */
  along(from: V3, way: V3, most = 2000): Hit | null {
    const it = this.look().ray({ x: from[0], y: from[1], z: from[2] }, { x: way[0], y: way[1], z: way[2] }, most, SOLID);
    return it && { at: [it.x, it.y, it.z], way: [it.nx, it.ny, it.nz], id: this.ids.get(it.body) ?? null, far: it.far };
  }
  /** Where a line meets the ground itself, also while it is being shaped. */
  onLand(from: V3, way: V3): V3 | null {
    const s = this.surface;
    if (!s) return null;
    const half = s.side / 2;
    const over = (t: number) => from[1] + way[1] * t - heightOf(s, from[0] + way[0] * t, from[2] + way[2] * t);
    let last = 0;
    for (let t = 0; t < 1400; t += Math.max(0.25, Math.min(6, Math.abs(over(t)) * 0.35))) {
      const [x, z] = [from[0] + way[0] * t, from[2] + way[2] * t];
      if (Math.abs(x) > half || Math.abs(z) > half || over(t) > 0) {
        last = t;
        continue;
      }
      if (!t) return null;
      let [a, b] = [last, t];
      for (let k = 0; k < 14; k++) {
        const m = (a + b) / 2;
        if (over(m) > 0) a = m;
        else b = m;
      }
      return [from[0] + way[0] * b, from[1] + way[1] * b, from[2] + way[2] * b];
    }
    return null;
  }
  /** What is under a place. */
  under(x: number, z: number, from = SKY): Hit | null {
    return this.along([x, from, z], [DOWN.x, DOWN.y, DOWN.z], from + SKY);
  }
  /** The things that a place is inside of, or nearer to than `r`. */
  around(at: V3, r = 0.05): string[] {
    const all = this.look().near({ x: at[0], y: at[1], z: at[2] }, r, 0, 0, SOLID);
    return [...new Set(all.filter((m) => m.far < 0).flatMap((m) => this.ids.get(m.body) ?? []))];
  }
  /** Whether a person has room to stand there. Answers with what is in their way. */
  room(at: V3): string[] {
    const all = this.look().near({ x: at[0], y: at[1] + 1.1, z: at[2] }, 0.28, 0.4, 0, SOLID);
    return [...new Set(all.filter((m) => m.far < -0.03).flatMap((m) => this.ids.get(m.body) ?? (m.body === this.ground ? ['ground'] : [])))];
  }

  /** Where a piece goes when it is put over a place, as its kind stands. `from`: from how high it comes down. */
  stand(piece: string, x: number, z: number, { from = SKY, size = 1 }: { from?: number; size?: number } = {}): { at: V3; tilt?: [number, number]; on: string | null } | null {
    const it = this.under(x, z, from);
    const how = standsOf({ id: piece });
    const water = this.doc.land?.water ?? null;
    if (how.on === 'water' && water !== null && (!it || it.at[1] < water)) return { at: [x, water + how.lift * size, z], on: null };
    if (!it) return water === null ? null : { at: [x, water + Math.max(0, how.lift) * size, z], on: null };
    const y = how.on === 'air' && water !== null ? Math.max(it.at[1], water) : it.at[1];
    return { at: [x, y + how.lift * size, z], on: it.id, ...(how.leans && it.way[1] > 0.6 ? { tilt: leaning(it.way) } : {}) };
  }
}

/** How something leans to lie along a slope, when it has no turn of its own. */
export function leaning([x, y, z]: V3, turn = 0): [number, number] {
  // The slope is said in the directions of the thing, which is turned first.
  const q = spin(turned(-turn), { x, y, z });
  const deg = 180 / Math.PI;
  const a = Math.atan2(q.z, q.y) * deg;
  return [a, -Math.atan2(q.x, Math.hypot(q.y, q.z)) * deg];
}
