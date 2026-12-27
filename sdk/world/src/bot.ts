import type { Bot, Person, Stop, Thing, Where } from './api.ts';
import type { Game } from './game.ts';
import { LAND, STEP, STILL, type Three } from './physics/index.ts';
import type { V3 } from './piece.ts';
import { Somebody } from './somebody.ts';
import type { Wish } from './walk.ts';

/**
 * Somebody who is not a person. One phone moves them, with the same legs as anybody, and what they are to do is in the room:
 * whoever says it, everybody sees the same, and if that phone leaves another one goes on with it.
 */
type Goal = {
  /** Counts what they were told to do, and the last of it that is done, and whether they got there. */
  n: number;
  d?: number;
  ok?: 0 | 1;
  to?: V3;
  /** Who they go after: a person or a thing. */
  w?: string;
  run?: 1;
  near?: number;
  /** Which phone said it. */
  by?: string;
  face?: V3 | string | null;
  j?: number;
};
/** What another phone says that they are to do, as far as it can be read. */
function readGoal(v: unknown): Goal | null {
  if (typeof v !== 'object' || v === null) return null;
  const { n, d, ok, to, w, run, near, by, face, j } = v as Record<string, unknown>;
  const count = (k: unknown) => (typeof k === 'number' && Math.abs(k) < 1e9 ? k : undefined);
  const place = (k: unknown) => (Array.isArray(k) && k.length === 3 && k.every((x) => typeof x === 'number' && Math.abs(x) < 1e4) ? (k as unknown as V3) : undefined);
  const text = (k: unknown) => (typeof k === 'string' ? k.slice(0, 80) : undefined);
  const many = count(n);
  if (many === undefined) return null;
  return { n: many, d: count(d), ok: ok ? 1 : ok === 0 ? 0 : undefined, to: place(to), w: text(w), run: run ? 1 : undefined, near: count(near), by: text(by), face: face === null ? null : (place(face) ?? text(face)), j: count(j) };
}

/** Squares of the way are this wide. */
const CELL = 0.6;
const FLAT = 0.68;
const NEAR = 2.6;

export class Robot extends Somebody implements Bot {
  private goal: Goal = { n: 0 };
  private readonly waiting: { n: number; done: (ok: boolean) => void }[] = [];
  private readonly ears = new Set<{ event: 'near' | 'press'; hear: (who: Person) => void }>();
  private way: V3[] = [];
  private search: Search | null = null;
  private stuck = 0;
  private best = Infinity;
  private since = 0;
  private hop = 0;
  private wasNear = false;
  private spoke = -99;
  home: { at: V3; turn: number } = { at: [0, 0, 0], turn: 0 };

  constructor(
    game: Game,
    id: string,
    name: string,
    private readonly words?: string,
  ) {
    super(game, id, name, '#8A8FA3', true);
  }

  // ---- what a script says

  /** What an event asked for is done by the phone that heard it. What every script says by itself is done by one. */
  private may() {
    const { game, goal } = this;
    return !game.shared.room || game.hearing > 0 || goal.by === game.shared.me || (game.isHost && !game.hasPerson(goal.by ?? null));
  }
  private ask(more: Omit<Goal, 'n'>): number {
    if (!this.may()) return this.goal.n;
    const next: Goal = { n: this.goal.n + 1, d: this.goal.d, face: this.goal.face, ...more, by: this.game.shared.me };
    this.game.shared.set(`g.${this.id}`, next);
    this.told(next);
    return next.n;
  }
  go(to: Where, how: { run?: boolean; near?: number } = {}): Promise<boolean> {
    const n = this.ask({ to: this.game.where(to), run: how.run ? 1 : undefined, near: how.near, face: undefined });
    return new Promise((done) => this.waiting.push({ n, done }));
  }
  follow(who: Person | Thing, how: { run?: boolean; near?: number } = {}) {
    this.ask({ w: who.id, run: how.run ? 1 : undefined, near: how.near ?? 1.6, face: undefined });
  }
  override stop() {
    // The legs are taken away by the same word when another phone moves them.
    if (this.leaving) super.stop();
    else this.ask({});
  }
  face(at: Where | null) {
    this.ask({ to: this.goal.to, w: this.goal.w, run: this.goal.run, near: this.goal.near, face: at === null ? null : typeof at === 'string' || Array.isArray(at) ? this.game.where(at) : (at as Person | Thing).id });
  }
  private steers: Parameters<Bot['steer']>[0] = null;
  steer(how: Parameters<Bot['steer']>[0]) {
    this.steers = how;
  }
  jump() {
    this.ask({ ...this.goal, j: (this.goal.j ?? 0) + 1 } as Omit<Goal, 'n'>);
  }
  wait(seconds: number) {
    return this.game.wait(seconds);
  }
  on(event: 'near' | 'press', hear: (who: Person) => void): Stop {
    const it = { event, hear };
    this.ears.add(it);
    return () => {
      this.ears.delete(it);
    };
  }
  leave() {
    this.game.dismiss(this);
  }

  // ---- what the game does with them

  told(said: unknown) {
    const v = readGoal(said);
    if (!v) return;
    const was = this.goal;
    this.goal = v;
    if (v.j !== was.j && v.j !== undefined) this.hop = 0.25;
    if (v.n !== was.n) {
      this.way = [];
      this.search = null;
      this.stuck = 0;
      this.best = Infinity;
      this.since = this.game.time;
    }
    const done = v.d ?? 0;
    for (let i = this.waiting.length - 1; i >= 0; i--)
      if (this.waiting[i].n <= done || this.waiting[i].n < v.n) {
        const [it] = this.waiting.splice(i, 1);
        it.done(it.n <= done && !!v.ok);
      }
  }
  /** Tells the others what is known of them. */
  save() {
    this.game.shared.set(`b.${this.id}`, this.kept);
  }
  private leaving = false;
  /** Whether this phone is the one that moves them. */
  leads(yes: boolean) {
    if (yes === !!this.walker) return;
    if (yes) this.game.stand(this);
    else {
      this.leaving = true;
      super.stop();
      this.leaving = false;
    }
  }
  private arrive(ok: boolean) {
    const { goal } = this;
    if (goal.d === goal.n) return;
    const next: Goal = { ...goal, d: goal.n, ok: ok ? 1 : 0, to: undefined };
    this.game.shared.set(`g.${this.id}`, next);
    this.told(next);
  }

  /** How far whoever plays here is from them, ten times a second. */
  passes(far: number) {
    const near = far < NEAR;
    if (near && !this.wasNear) {
      for (const e of this.ears) if (e.event === 'near') this.game.heardBy(() => e.hear(this.game.me));
      if (this.words && this.game.time - this.spoke > 8) this.speak();
    }
    this.wasNear = near;
  }
  private speak() {
    this.spoke = this.game.time;
    if (this.words) this.game.face.say(this, this.words);
  }
  get pressed() {
    return !!this.words || [...this.ears].some((e) => e.event === 'press');
  }
  press(who: Somebody) {
    this.speak();
    for (const e of [...this.ears]) if (e.event === 'press') this.game.heardBy(() => e.hear(who));
  }

  /** Where they want to go in this step. */
  thinks(): Wish {
    const w = this.walker!;
    const { goal, game, wish } = this;
    wish.x = wish.z = 0;
    if (this.steers) {
      const { x, z, jump } = this.steers(STEP);
      const k = 1 / Math.max(1, Math.hypot(x, z));
      if (Number.isFinite(x * k + z * k)) [wish.x, wish.z] = [x * k, z * k];
      wish.jump = !!jump;
      return wish;
    }
    wish.jump = this.hop > 0;
    this.hop = Math.max(0, this.hop - STEP);
    const after = goal.w ? (game.person(goal.w)?.at ?? game.byId(goal.w)?.at) : undefined;
    const to = after ?? goal.to;
    if (typeof goal.face === 'string') this.eyes = game.person(goal.face)?.at ?? game.byId(goal.face)?.at ?? null;
    else this.eyes = goal.face ?? null;
    if (!to) {
      if (this.eyes) this.turnTo(this.eyes);
      return wish;
    }
    const { at } = w;
    const far = Math.hypot(to[0] - at.x, to[2] - at.z);
    const enough = goal.near ?? 0.35;
    if (far < enough && Math.abs(to[1] - at.y) < 1.6) {
      if (goal.to) this.arrive(true);
      else this.turnTo(to);
      this.way = [];
      this.best = Infinity;
      return wish;
    }
    // A way around, when it is not straight ahead.
    this.search?.go(50);
    if (this.search?.found) {
      this.way = this.search.found;
      this.search = null;
    }
    while (this.way.length && Math.hypot(this.way[0][0] - at.x, this.way[0][2] - at.z) < 0.4) this.way.shift();
    const next = this.way[0] ?? to;
    if (far < this.best - 0.15) [this.best, this.stuck] = [far, 0];
    else this.stuck += STEP;
    const every = after ? 1.2 : 2.5;
    if (!this.search && (this.stuck > 0.5 || (!this.way.length && game.time - this.since > 0.05 && this.blocked(next))) && game.time - this.since > (this.since ? 0.6 : 0)) {
      this.since = game.time;
      this.search = new Search(game, at, to);
    }
    if (this.stuck > every && w.ground) this.hop = 0.3;
    if (this.stuck > 7) {
      this.stuck = 0;
      this.best = Infinity;
      if (goal.to) this.arrive(false);
      return wish;
    }
    const [dx, dz] = [next[0] - at.x, next[2] - at.z];
    const long = Math.hypot(dx, dz) || 1;
    const run = goal.run || (after && far > 5);
    const much = (run ? 1 : 0.5) * Math.min(1, Math.max(0.35, far / 1.2));
    wish.x = (dx / long) * much;
    wish.z = (dz / long) * much;
    // Up onto something, or over a hole.
    if (w.ground && next[1] > at.y + 0.42 && long < 1.5) this.hop = 0.35;
    if (this.hop > 0) {
      wish.jump = true;
      const k = 1 / (Math.hypot(wish.x, wish.z) || 1);
      wish.x *= Math.max(1, k * 0.7);
      wish.z *= Math.max(1, k * 0.7);
    }
    return wish;
  }
  private blocked(to: V3) {
    const { at, body } = this.walker!;
    const by = { x: to[0] - at.x, y: 0, z: to[2] - at.z };
    const far = Math.hypot(by.x, by.z);
    const k = Math.min(1, 2.5 / far);
    return !!this.game.physics.cast({ x: at.x, y: at.y + 0.98, z: at.z }, { x: by.x * k, y: 0, z: by.z * k }, 0.28, 0.32, LAND | STILL, body);
  }
  private turnTo(at: V3) {
    const w = this.walker!;
    const to = (Math.atan2(at[0] - w.at.x, at[2] - w.at.z) * 180) / Math.PI;
    w.turn += ((((to - w.turn) % 360) + 540) % 360 - 180) * Math.min(1, 7 * STEP);
  }
}

type Node = { x: number; y: number; z: number; g: number; f: number; from: Node | null; done: boolean };
/**
 * A way from one place to another over the ground, a few squares in each step, so that nobody's picture stops for it. It ends
 * at the place, or as near to it as there is a way.
 */
export class Search {
  found: V3[] | null = null;
  private readonly open: Node[] = [];
  private readonly known = new Map<string, Node>();
  private left = 900;
  private nearest: Node;
  constructor(
    private readonly game: Game,
    from: Three,
    private readonly to: V3,
  ) {
    const first: Node = { x: 0, y: from.y, z: 0, g: 0, f: this.guess(from.x, from.y, from.z), from: null, done: false };
    this.zero = { x: from.x, z: from.z };
    this.nearest = first;
    this.open.push(first);
    this.known.set(`0 0 ${Math.round(from.y)}`, first);
  }
  private readonly zero: { x: number; z: number };
  private guess(x: number, y: number, z: number) {
    return Math.hypot(this.to[0] - x, this.to[2] - z) + Math.abs(this.to[1] - y) * 0.6;
  }
  go(many: number) {
    const { game, zero, open } = this;
    const { physics } = game;
    while (many-- > 0 && !this.found) {
      let best = 0;
      for (let i = 1; i < open.length; i++) if (open[i].f < open[best].f) best = i;
      const it = open[best];
      if (!it || this.left-- <= 0) return this.end(this.nearest);
      open[best] = open[open.length - 1];
      open.pop();
      if (it.done) continue;
      it.done = true;
      const [x, z] = [zero.x + it.x * CELL, zero.z + it.z * CELL];
      const h = this.guess(x, it.y, z);
      if (h < this.guess(zero.x + this.nearest.x * CELL, this.nearest.y, zero.z + this.nearest.z * CELL)) this.nearest = it;
      if (Math.hypot(this.to[0] - x, this.to[2] - z) < CELL * 1.1 && Math.abs(this.to[1] - it.y) < 1.5) return this.end(it, true);
      for (let k = 0; k < 8; k++) {
        const [i, j] = [it.x + WAYS[k][0], it.z + WAYS[k][1]];
        const [nx, nz] = [zero.x + i * CELL, zero.z + j * CELL];
        const down = physics.ray({ x: nx, y: it.y + 1.9, z: nz }, { x: 0, y: -1, z: 0 }, 4.8, LAND | STILL);
        if (!down || down.ny < FLAT) continue;
        const up = down.y - it.y;
        if (up > 1.45) continue;
        const key = `${i} ${j} ${Math.round(down.y)}`;
        const had = this.known.get(key);
        const deep = game.waterAt({ x: nx, y: down.y, z: nz });
        const g = it.g + CELL * (k < 4 ? 1 : 1.42) + (up > 0.42 ? 1.6 : 0) + (up < -0.8 ? 1.2 : 0) + (deep !== null && deep - down.y > 0.8 ? 1.5 : 0);
        if (had && had.g <= g + 1e-6) continue;
        const high = Math.max(it.y, down.y) + 1.02;
        if (physics.cast({ x, y: high, z }, { x: nx - x, y: 0, z: nz - z }, 0.27, 0.34, LAND | STILL)) continue;
        const node: Node = { x: i, y: down.y, z: j, g, f: g + this.guess(nx, down.y, nz), from: it, done: false };
        this.known.set(key, node);
        open.push(node);
      }
    }
  }
  private end(it: Node, there = false) {
    const all: V3[] = [];
    for (let n: Node | null = it; n && n.from; n = n.from) all.push([this.zero.x + n.x * CELL, n.y, this.zero.z + n.z * CELL]);
    all.reverse();
    // Only where it turns or climbs: between those they walk straight.
    this.found = all.filter((p, i) => {
      const [a, b] = [all[i - 1], all[i + 1]];
      return !a || !b || Math.abs(p[1] - a[1]) > 0.3 || Math.abs((b[0] - p[0]) - (p[0] - a[0])) > 0.01 || Math.abs((b[2] - p[2]) - (p[2] - a[2])) > 0.01;
    });
    if (there) this.found.push([...this.to]);
  }
}
const WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
