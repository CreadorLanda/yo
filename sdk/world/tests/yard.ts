/** A small world for one test: boxes, slopes and what moves, with somebody in it whose finger the test holds. */
import { LOOSE, MOVING, Physics, STEP, STILL, spin, times, turned, type Pose, type Three, type Turn } from '../src/physics';
import type { Solid } from '../src/piece';
import { Walker, type Around, type Feel, type News, type Wish } from '../src/walk';

export type Way = (t: number) => { at: Three; turn?: number; q?: Turn };
type Mover = { way: Way; was: Pose; is: Pose };
const back = (q: Turn): Turn => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });

export class Yard {
  t = 0;
  readonly movers = new Map<number, Mover>();
  readonly feels = new Map<number, Feel>();
  water: number | null = null;
  wind: ((at: Three) => Three | null) | null = null;
  readonly news: News[] = [];
  readonly me: Walker;
  readonly wish: Wish = { x: 0, z: 0, jump: false };
  readonly path: { t: number; x: number; y: number; z: number; vy: number; ground: boolean; doing: string; seen: number }[] = [];
  constructor(readonly p: Physics) {
    const around: Around = {
      physics: p,
      gone: (body, at) => {
        const m = this.movers.get(body);
        if (!m) return null;
        const { was, is } = m;
        const on = spin(back(was.q), { x: at.x - was.x, y: at.y - was.y, z: at.z - was.z });
        const to = spin(is.q, on);
        return { x: is.x + to.x, y: is.y + to.y, z: is.z + to.z };
      },
      turned: (body) => {
        const m = this.movers.get(body);
        if (!m) return 0;
        const by = times(m.is.q, back(m.was.q));
        return (2 * Math.atan2(by.y, by.w) * 180) / Math.PI;
      },
      feel: (body) => this.feels.get(body),
      water: () => this.water,
      wind: (at) => this.wind?.(at) ?? null,
    };
    this.me = new Walker(around, (n) => this.news.push(n));
    this.me.body = p.body('moved', { x: 0, y: -100, z: 0 });
  }
  static async open(floor: number | null = 0) {
    const it = new Yard(await Physics.open());
    if (floor !== null) it.box([0, floor - 0.5, 0], [100, 0.5, 100]);
    return it;
  }
  box(at: [number, number, number], half: [number, number, number], { turn = 0, tilt, feel, round = 0.05 }: { turn?: number; tilt?: [number, number]; feel?: Feel; round?: number } = {}) {
    return this.shape(at, { kind: 'box', half, round }, { turn, tilt, feel });
  }
  shape(at: [number, number, number], solid: Solid, { turn = 0, tilt, feel }: { turn?: number; tilt?: [number, number]; feel?: Feel } = {}) {
    const b = this.p.body('still', { x: at[0], y: at[1], z: at[2] }, turned(turn, tilt));
    this.p.part(b, STILL, solid);
    if (feel) this.feels.set(b, feel);
    return b;
  }
  mover(way: Way, half: [number, number, number], feel?: Feel) {
    const { at, turn = 0, q = turned(turn) } = way(0);
    const b = this.p.body('moved', at, q);
    this.p.part(b, MOVING, { kind: 'box', half, round: 0.05 });
    this.movers.set(b, { way, was: { ...at, q }, is: { ...at, q } });
    if (feel) this.feels.set(b, feel);
    return b;
  }
  loose(at: [number, number, number], solid: Solid, kilos: number) {
    const b = this.p.body('loose', { x: at[0], y: at[1], z: at[2] }, undefined, { slow: 0.2, turns: 0.6 });
    const volume = solid.kind === 'box' ? solid.half[0] * solid.half[1] * solid.half[2] * 8 : solid.kind === 'ball' ? 4.19 * solid.r ** 3 : 1;
    this.p.part(b, LOOSE, solid, [1, 1, 1], { hold: 0.6, heavy: kilos / volume });
    return b;
  }
  /** Lets this many seconds go by, with what the finger wants. */
  go(seconds: number, wish: Partial<Wish> | ((t: number) => Partial<Wish>) = {}) {
    const from = this.t;
    for (let i = 0; i < Math.round(seconds / STEP); i++) {
      this.t += STEP;
      Object.assign(this.wish, { x: 0, z: 0, jump: false }, typeof wish === 'function' ? wish(this.t - from) : wish);
      for (const [b, m] of this.movers) {
        m.was = m.is;
        const { at, turn = 0, q = turned(turn) } = m.way(this.t);
        m.is = { ...at, q };
        this.p.go(b, at, q);
      }
      this.p.step();
      this.me.step(this.wish);
      const { x, y, z } = this.me.at;
      this.p.go(this.me.body, { x, y: y + 0.8, z }, { x: 0, y: 0, z: 0, w: 1 });
      this.path.push({ t: this.t, x, y, z, vy: this.me.v.y, ground: !!this.me.ground, doing: this.me.doing, seen: y + this.me.lift });
    }
    return this.me;
  }
  /** Of the last seconds. */
  last(seconds: number) {
    return this.path.filter((p) => p.t > this.t - seconds + 1e-9);
  }
}
