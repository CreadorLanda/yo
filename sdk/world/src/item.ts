import type { Thing, Value, Where } from './api.ts';
import { blinks, crumbles, goes, opened, placed, together, upright } from './does.ts';
import { isColor, readDoings, type Does, type Doings, type Thing as ThingFile } from './format.ts';
import type { Game } from './game.ts';
import { GHOST, LOOSE, MOVING, STILL, spin, turned, type Going, type Pose } from './physics/index.ts';
import type { Made, Piece, Solid, V3 } from './piece.ts';
import type { Placed } from './seen.ts';
import { boxOf, shellOf, within, type Shell } from './shell.ts';
import type { Feel } from './walk.ts';

/** What was changed in a thing after the file, as it is kept in the room: few letters, because there may be many. */
export type Changed = {
  /** Hidden. */
  h?: 1;
  /** Out of the world for good. */
  u?: 1;
  /** Somewhere else, and turned. */
  p?: [x: number, y: number, z: number, turn: number];
  /** On its way: from where, to where, from when, and for how long. */
  g?: [V3, V3, from: number, long: number];
  c?: string;
  d?: Doings;
  v?: Record<string, Value>;
};
/** A door: where to, since when, where it was then, and until when it stays open (0: until it is told). */
export type Door = [to: 0 | 1, at: number, was: number, until: number];

const isAny = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const numbers = (v: unknown, n: number, most: number) => Array.isArray(v) && v.length === n && v.every((x) => typeof x === 'number' && Math.abs(x) < most);
/** What another phone says of a thing, as far as it can be read. */
export function readChanged(v: unknown): Changed | null {
  if (!isAny(v)) return null;
  const { h, u, p, g, c, d, v: kept } = v;
  const out: Changed = {};
  if (h) out.h = 1;
  if (u) out.u = 1;
  if (numbers(p, 4, 1e4)) out.p = p as Changed['p'];
  if (Array.isArray(g) && g.length === 4 && numbers(g[0], 3, 1e4) && numbers(g[1], 3, 1e4) && numbers(g.slice(2), 2, 1e9) && g[3] >= 0.05) out.g = g as Changed['g'];
  if (isColor(c)) out.c = c;
  if (isAny(d)) out.d = readDoings(d).does;
  if (isAny(kept)) out.v = kept as Record<string, Value>;
  return out;
}

const cm = (v: number) => Math.round(v * 1000) / 1000;
export const v3 = (p: { x: number; y: number; z: number }): V3 => [cm(p.x), cm(p.y), cm(p.z)];

/** Something in the world: what it is, where it is now, and what can be touched of it. */
export class Item implements Thing {
  readonly id: string;
  readonly piece: string;
  readonly made: Made;
  /** Where it was put, before it does anything. */
  base: Pose;
  readonly size: V3;
  /** What the piece does and what was written for this one. */
  what: Does;
  /** Where it is, and where it was a step ago. */
  readonly is: Pose;
  readonly was: Pose;
  body = -1;
  kind: 'still' | 'moved' | 'loose' | 'ghost' = 'still';
  /** Its number among the things that every phone has. -1: it came later. */
  number = -1;
  /** It came with a world that was laid in this one, and goes with it. */
  laid = false;
  hidden = false;
  /** Who took it, and when. */
  taken: { by: string; at: number } | null = null;
  /** When somebody stepped on it, if it falls. */
  fell: number | undefined;
  door: Door | undefined;
  changed: Changed = {};
  /** Somebody has it in their hands, or drives it. */
  held: string | null = null;
  /** Of a loose one: whose phone moves it, since when, and how it goes. */
  owner: string | null = null;
  since = -1e9;
  readonly going: Going = { x: 0, y: 0, z: 0, q: { x: 0, y: 0, z: 0, w: 1 }, v: { x: 0, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 }, rests: true };
  /** What is seen of it, in this picture. */
  fades = 1;
  shakes = 0;
  drops = 0;
  bright = 1;
  solid = true;
  shown: Placed | null = null;
  /** It jumped to another place, and what was on it did not. */
  leapt = false;
  private lap = 0;
  gone = false;
  lingers = 0;
  /** Kilos in each cubic metre: what floats is lighter than water. */
  density = 1000;
  /** When it was last heard hitting something, and until when a button is not pressed again. */
  heard = -1;
  pressed = -1;
  /** Something that people ride, and that is not where it was put. */
  driven = false;

  constructor(
    readonly game: Game,
    readonly file: ThingFile,
    readonly model: Piece,
  ) {
    this.id = file.id;
    this.piece = file.piece;
    this.made = game.made(model, file.with);
    this.size = typeof file.size === 'number' ? [file.size, file.size, file.size] : (file.size ?? [1, 1, 1]);
    this.base = { x: file.at[0], y: file.at[1], z: file.at[2], q: turned(file.turn ?? 0, file.tilt) };
    this.is = { ...this.base };
    this.was = { ...this.base };
    this.what = together(model.does, file.does);
  }

  // ---- what a game sees

  get name() {
    return this.file.name;
  }
  get tags() {
    return this.file.tags ?? [];
  }
  get at(): V3 {
    // What rolls is over its foot only now and then: where it is is under its middle.
    if (this.kind !== 'loose') return v3(this.is);
    const c = this.middle();
    return v3({ x: c.x, y: c.y - (this.model.size[1] * this.size[1]) / 2, z: c.z });
  }
  /** The middle of it, wherever its foot is. */
  middle(at: Pose = this.is): { x: number; y: number; z: number } {
    const up = spin(at.q, { x: 0, y: (this.model.size[1] * this.size[1]) / 2, z: 0 });
    return { x: at.x + up.x, y: at.y + up.y, z: at.z + up.z };
  }
  get turn() {
    const q = upright(this.is.q);
    return cm((((Math.atan2(q.y, q.w) * 360) / Math.PI) % 360 + 360) % 360);
  }
  get there() {
    return !this.gone && this.solid && !this.held;
  }
  get<T extends Value = Value>(name: string): T | undefined {
    return this.changed.v?.[name] as T | undefined;
  }
  set(name: string, value: Value | undefined) {
    const v = { ...this.changed.v };
    if (value === undefined || value === null) delete v[name];
    else v[name] = value;
    this.keep({ v });
  }
  put(at: Where, turn = this.turn) {
    if (!this.game.can('put', at, turn)) return;
    const to = this.game.where(at);
    this.keep({ p: [...to, turn], g: undefined });
  }
  go(to: Where, seconds = 1) {
    if (!this.game.can('go', to, seconds)) return;
    const from = v3(this.base);
    this.keep({ g: [from, this.game.where(to), this.game.time, Math.max(0.05, seconds)] });
  }
  hide() {
    this.keep({ h: 1 });
  }
  show() {
    this.keep({ h: undefined });
    if (this.taken) this.game.untake(this);
  }
  color(name: string) {
    if (isColor(name)) this.keep({ c: name });
    else this.game.wrong({ pt: `color(${JSON.stringify(name)}): isso não é uma cor. Usa uma do kit, como "coral", ou uma como "#FF7A59".`, en: `color(${JSON.stringify(name)}): that is not a colour. Use one of the kit, like "coral", or one like "#FF7A59".` });
  }
  does(what: { [K in keyof Doings]: Doings[K] | true }) {
    const { does, findings } = readDoings(what, this.what);
    this.game.found(findings);
    if (Object.keys(does).length) this.keep({ d: { ...this.changed.d, ...does } });
  }
  push(by: V3) {
    if (!this.game.can('push', by)) return;
    this.game.throwItem(this, by);
  }
  shake() {
    this.game.shakeItem(this);
  }
  open(yes = true) {
    this.game.openDoor(this, yes);
  }
  drop() {
    this.game.dropItem(this);
  }
  private keep(more: Changed) {
    this.game.changeItem(this, { ...this.changed, ...more });
  }

  // ---- what the game does with it

  /** What there is to know of it changed: here, or on another phone. */
  apply(changed: Changed) {
    const was = this.changed;
    this.changed = changed;
    this.hidden = !!changed.h;
    if (changed.p) this.base = { x: changed.p[0], y: changed.p[1], z: changed.p[2], q: turned(changed.p[3], this.file.tilt) };
    this.what = together(this.model.does, { ...this.file.does, ...changed.d });
    if (JSON.stringify(was.d) !== JSON.stringify(changed.d) || JSON.stringify(was.p) !== JSON.stringify(changed.p) || !!was.g !== !!changed.g) this.build();
    if (was.c !== changed.c) this.game.face.dress(this);
  }

  /** Whether it has to be looked at in every step. */
  get lives() {
    const w = this.what;
    return !!(goes(w) || w.blink || w.rides || this.changed.g || this.fell !== undefined || this.taken || this.kind === 'loose' || this.held || this.shakes || this.fades < 1);
  }

  /** Its body in the physics, made again when what it does is something else. */
  build() {
    const { physics } = this.game;
    this.unbuild();
    if (this.gone) return;
    const w = this.what;
    const { solid } = this.made;
    // Wind has nothing that can be touched, and is felt wherever it is.
    const ghost = !!(this.file.ghost || w.take || (w.push && !solid.length));
    const loose = this.file.still === false && !goes(w) && !ghost && solid.length > 0;
    this.kind = loose ? 'loose' : goes(w) || this.changed.g || w.rides ? 'moved' : ghost ? 'ghost' : 'still';
    const p = loose && !this.going.rests ? this.going : this.at0(this.game.time);
    Object.assign(this.is, { x: p.x, y: p.y, z: p.z, q: p.q });
    Object.assign(this.was, this.is);
    const stuff = this.model.body;
    this.body = physics.body(loose ? 'loose' : this.kind === 'moved' ? 'moved' : 'still', this.is, this.is.q, { slow: 0.2, turns: solid.some((s) => s.kind === 'ball') ? 1.3 : 1, fast: loose && Math.max(...this.model.size) * Math.max(...this.size) < 0.7 });
    this.game.bodies.set(this.body, this);
    const kind = ghost ? GHOST : loose ? LOOSE : this.kind === 'moved' ? MOVING : STILL;
    const how = { hold: w.slip ? 0.7 * (1 - w.slip.much) : 1 - (stuff?.slide ?? 0.4) * 0.8, bounce: stuff?.bounce ?? (w.bounce ? 0.95 : 0), heavy: 1 };
    let many = 0;
    const room = solid.reduce((n, s) => n + roomIn(s), 0) * this.size[0] * this.size[1] * this.size[2];
    // A bigger one is heavier.
    if (loose) this.density = how.heavy = Math.min(900, Math.max(5, ((stuff?.kilos ?? 20) * this.size[0] * this.size[1] * this.size[2]) / Math.max(0.001, room)));
    for (const s of solid) many += physics.part(this.body, kind, s, this.size, how) ? 1 : 0;
    // What is only gone through is felt in all of its room, and what is taken a little around it.
    const [wide, high, deep] = this.model.size;
    // Some hang down from the place that they are held by.
    const { box: [lo, hi] } = this.model.box ? { box: this.model.box } : { box: boxOf(this.made, this.model.size) };
    const mid: V3 = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
    const box = (x: number, z: number, more = 0): Solid => ({ kind: 'box', half: [wide * x, (high + more) / 2, z], at: [0, (high + more) / 2, 0] });
    if (w.take) physics.part(this.body, GHOST, { kind: 'ball', r: Math.max(0.55, Math.max(wide, high) * 0.55), at: mid }, this.size);
    // Wind blows in the room that it says, and not only where its mist is seen.
    else if (ghost && !many && w.push) physics.part(this.body, GHOST, box(0.5, deep / 2), this.size);
    else if (ghost && !many) physics.part(this.body, GHOST, { kind: 'box', half: [(hi[0] - lo[0]) / 2, (hi[1] - lo[1]) / 2, (hi[2] - lo[2]) / 2], at: mid }, this.size);
    if (w.check || w.finish) physics.part(this.body, GHOST, box(0.46, Math.max(0.35, deep / 2), 0.3), this.size);
    if (w.send) physics.part(this.body, GHOST, box(0.3, 0.12), this.size);
    if (w.swims) physics.part(this.body, GHOST, box(0.5, deep / 2), this.size);
    const { push } = w;
    if (push && !ghost && blows(push.by)) physics.part(this.body, GHOST, { kind: 'post', r: Math.min(wide, deep) * 0.46, high: push.by[1] * 0.62, at: [0, high * 0.5, 0] });
    this.solid = true;
    this.driven = false;
    this.lap = 0;
    this.step(this.game.time, true);
    this.game.watch(this);
  }
  unbuild() {
    if (this.body < 0) return;
    this.game.physics.drop(this.body);
    this.game.bodies.delete(this.body);
    this.body = -1;
  }

  /** Where its clock puts it. */
  private at0(t: number): Pose & { lap: number } {
    const { g } = this.changed;
    let { base } = this;
    if (g) {
      const [from, to, at, long] = g;
      const u = Math.min(1, Math.max(0, (t - at) / long));
      const s = (1 - Math.cos(Math.PI * u)) / 2;
      base = { ...base, x: from[0] + (to[0] - from[0]) * s, y: from[1] + (to[1] - from[1]) * s, z: from[2] + (to[2] - from[2]) * s };
    }
    return placed(base, this.what, t, this.openness(t));
  }
  /** How far its door has gone. */
  openness(t: number): number {
    const { opens } = this.what;
    if (!opens || !this.door) return 0;
    const [to, at, was, until] = this.door;
    if (to && until && t > until) return opened(opens.by, { to: 0, at: until, was: opened(opens.by, { to: 1, at, was }, until) }, t);
    return opened(opens.by, { to, at, was }, t);
  }
  /** Whether it is on its way to being open, or there. */
  isOpen(t: number) {
    return !!this.door && this.door[0] === 1 && (!this.door[3] || t < this.door[3]);
  }

  /** One step: where it is now, and whether it is there. */
  step(t: number, first = false) {
    const { physics } = this.game;
    const w = this.what;
    this.leapt = first;
    if (this.kind === 'moved' && !this.held && !this.driven) {
      Object.assign(this.was, this.is);
      const p = this.at0(t);
      const leaps = first || p.lap !== this.lap || Math.hypot(p.x - this.is.x, p.y - this.is.y, p.z - this.is.z) > 1.5;
      this.lap = p.lap;
      if (p.x !== this.is.x || p.y !== this.is.y || p.z !== this.is.z || p.q !== this.is.q) {
        Object.assign(this.is, { x: p.x, y: p.y, z: p.z, q: p.q });
        if (leaps) {
          physics.put(this.body, this.is, this.is.q);
          this.leapt = true;
          Object.assign(this.was, this.is);
        } else physics.go(this.body, this.is, this.is.q);
      }
    }
    let [there, seen] = [!this.hidden, this.hidden ? 0 : 1];
    this.shakes = Math.max(0, this.shakes - 1 / 24);
    this.drops = 0;
    if (w.blink) {
      const b = blinks(w.blink, t);
      there &&= b.there;
      seen *= b.seen;
    }
    if (w.crumble && this.fell !== undefined) {
      const c = crumbles(w.crumble, this.fell, t);
      there &&= c.there;
      seen *= c.seen;
      this.shakes = Math.max(this.shakes, c.shakes);
      this.drops = c.drop;
      if (t > this.fell + w.crumble.after + w.crumble.back + 1) this.fell = undefined;
    }
    if (this.taken) {
      const back = w.take?.back;
      const since = back === undefined ? -1 : t - this.taken.at - back;
      if (since < 0) [there, seen] = [false, 0];
      else {
        seen *= Math.min(1, 0.1 + since * 4);
        if (since > 0.3) this.taken = null;
      }
    }
    if (this.held) {
      there = false;
      this.carried(this.held);
    }
    this.fades = seen;
    if (there !== this.solid) {
      this.solid = there;
      physics.there(this.body, there);
    }
  }

  /** In somebody's hands it is where they are. */
  private carried(by: string) {
    const who = this.game.person(by);
    if (!who) return;
    const at = who.walker?.at ?? who.seen;
    const turn = ((who.walker?.turn ?? who.seen.turn) * Math.PI) / 180;
    Object.assign(this.was, this.is);
    Object.assign(this.is, { x: at.x + Math.sin(turn) * 0.4 * who.size, y: at.y + 0.6 * who.size, z: at.z + Math.cos(turn) * 0.4 * who.size });
  }

  /** What it does to whoever stands on it or touches it. */
  feel(): Feel | undefined {
    const w = this.what;
    const belt = w.push && !blows(w.push.by) ? spin(upright(this.is.q), { x: w.push.by[0], y: 0, z: w.push.by[2] }) : undefined;
    if (!w.slip && !belt && !w.bounce && !w.climbs) return undefined;
    return { slip: w.slip?.much, belt, bounce: w.bounce?.high, climbs: !!w.climbs };
  }
  /** A place in it, in the measures of the world. */
  spot(name: string): (V3 & { turn?: number }) | null {
    const it = this.made.spots?.[name];
    if (!it) return null;
    const p = spin(this.is.q, { x: it.at[0] * this.size[0], y: it.at[1] * this.size[1], z: it.at[2] * this.size[2] });
    const out: V3 & { turn?: number } = [this.is.x + p.x, this.is.y + p.y, this.is.z + p.z];
    out.turn = this.turn + (it.turn ?? 0);
    return out;
  }
  /** The top of it, where words go. */
  get top(): V3 {
    return [this.is.x, this.is.y + this.model.size[1] * this.size[1], this.is.z];
  }
  private shell_: Shell | null = null;
  /** What is seen of it, as large as it is here. */
  get shell(): Shell {
    return (this.shell_ ??= shellOf(this.made, this.model.size, this.size));
  }
  /** One can go through all of it: nothing in it stops anybody. */
  get through() {
    return this.kind === 'ghost' || !this.made.solid.length;
  }
  /** One shape with no hollows, and nothing in it that is felt from outside: there is no way in. */
  get full() {
    const w = this.what;
    return !this.through && this.made.solid.length === 1 && this.made.solid[0].kind !== 'mesh' && !(w.check || w.finish || w.send || w.swims || w.push);
  }
  /** Whether any of an upright line, `more` metres thick, is in what is seen of it. */
  holds(x: number, y: number, z: number, high: number, more: number): boolean {
    const { is } = this;
    const back = { x: -is.q.x, y: -is.q.y, z: -is.q.z, w: is.q.w };
    const a = spin(back, { x: x - is.x, y: y - is.y, z: z - is.z });
    const up = spin(back, { x: 0, y: high, z: 0 });
    return within(this.shell, [a.x, a.y, a.z], [a.x + up.x, a.y + up.y, a.z + up.z], more);
  }
  /** How far a place is from it, along the ground and up: its room counts, and not only its middle. */
  from(p: { x: number; y: number; z: number }): number {
    const [w, h, d] = this.model.size;
    const q = { x: -this.is.q.x, y: -this.is.q.y, z: -this.is.q.z, w: this.is.q.w };
    const on = spin(q, { x: p.x - this.is.x, y: p.y - this.is.y, z: p.z - this.is.z });
    const out = (v: number, half: number) => Math.max(0, Math.abs(v) - half);
    return Math.hypot(out(on.x, (w * this.size[0]) / 2), out(on.y + 0.8 - (h * this.size[1]) / 2, (h * this.size[1]) / 2 + 0.8), out(on.z, (d * this.size[2]) / 2));
  }
}

/** Air that goes up, and not a belt. */
export const blows = (by: V3) => by[1] > 0.5 && by[1] > Math.hypot(by[0], by[2]);
/** Cubic metres of a shape, more or less: for how heavy it is. */
function roomIn(s: Solid): number {
  switch (s.kind) {
    case 'box':
      return 8 * s.half[0] * s.half[1] * s.half[2];
    case 'ball':
      return 4.19 * s.r ** 3;
    case 'post':
      return Math.PI * s.r * s.r * s.high;
    case 'cone':
      return (Math.PI * s.r * s.r * s.high) / 3;
    default: {
      const p = s.points;
      const [lo, hi] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
      for (let i = 0; i < p.length; i++) [lo[i % 3], hi[i % 3]] = [Math.min(lo[i % 3], p[i]), Math.max(hi[i % 3], p[i])];
      return (hi[0] - lo[0]) * (hi[1] - lo[1]) * (hi[2] - lo[2]) * 0.6;
    }
  }
}
