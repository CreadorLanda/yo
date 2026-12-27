import type { Person, Thing, Value, Where, Which, Words } from './api.ts';
import type { Game } from './game.ts';
import { v3, type Item } from './item.ts';
import { lookFor, readLook, writeLook, type PersonLook } from './look.ts';
import type { V3 } from './piece.ts';
import type { Doing, Mood, Move } from './seen.ts';
import { hexOf } from './seen/color.ts';
import { DOINGS, from, pack, Track, unpack, type Moment } from './track.ts';
import { PACE, Walker, type Wish } from './walk.ts';

/** What there is to know of somebody besides where they are, as it travels: it changes seldom. */
export type Kept = {
  /** Their look. */
  l?: string;
  /** What the game keeps about them. */
  v?: Record<string, Value>;
  /** How fast, how high and how big, when it is not as anybody. */
  f?: number;
  h?: number;
  z?: number;
  /** Out of the round. */
  o?: 1;
  /** What is in their hands, what they sit on, and what they ride and in which seat. */
  i?: string;
  s?: string;
  r?: [id: string, seat: number];
  /** The last place they reached. */
  c?: string;
};

/** What another phone says of its person, as far as it can be read. */
function readKept(v: unknown): Kept | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null;
  const { l, v: own, f, h, z, o, i, s, r, c } = v as Record<string, unknown>;
  const text = (k: unknown) => (typeof k === 'string' && k.length <= 120 ? k : undefined);
  const seat = Array.isArray(r) && typeof r[0] === 'string' && Number.isInteger(r[1]) && r[1] >= 0 && r[1] < 16 ? ([r[0], r[1]] as [string, number]) : undefined;
  const out: Kept = {
    l: text(l),
    v: typeof own === 'object' && own !== null && !Array.isArray(own) ? (own as Record<string, Value>) : undefined,
    f: f === undefined ? undefined : held(f, 0, 5),
    h: h === undefined ? undefined : held(h, 0, 10),
    z: z === undefined ? undefined : held(z, 0.3, 4),
    o: o ? 1 : undefined,
    i: text(i),
    s: text(s),
    r: seat,
    c: text(c),
  };
  for (const k of Object.keys(out) as (keyof Kept)[]) if (out[k] === undefined) delete out[k];
  return out;
}
const held = (v: unknown, least: number, most: number) => (typeof v === 'number' && isFinite(v) ? Math.min(most, Math.max(least, v)) : 1);

/** Somebody in the world: this phone moves them, or another one says how they go. */
export class Somebody implements Person {
  name: string;
  color: string;
  away = false;
  kept: Kept = {};
  look_: PersonLook;
  /** Only of those that this phone moves. */
  walker: Walker | null = null;
  readonly wish: Wish = { x: 0, z: 0, jump: false };
  readonly track = new Track();
  /** Where they are drawn in this picture. */
  readonly seen: Moment & { gone: number } = { t: 0, x: 0, y: 0, z: 0, turn: 0, vx: 0, vy: 0, vz: 0, doing: 'stand', on: -1, put: 0, floor: 0, gone: 0 };
  /** Where they were in the last step, for what is between two. */
  readonly was = { x: 0, y: 0, z: 0, turn: 0 };
  /** Goes up when they are put somewhere else. */
  puts = 0;
  /** What they are on, near and in, for what they touch only now. */
  readonly touched = new Map<Item, number>();
  /** What they are in, and whether what it does reaches them there, or they are only in what is seen of it. */
  readonly inside = new Map<Item, boolean>();
  /** Safe after they came back, not sent again and not arrived again, until these moments. And since when they are on their way. */
  spared = 0;
  sent = 0;
  finished = 0;
  began = 0;
  /** Since when they sit. */
  sat = 0;
  /** Where they look, when it is not ahead. */
  eyes: V3 | null = null;

  constructor(
    readonly game: Game,
    readonly id: string,
    name: string,
    color: string,
    readonly isBot = false,
  ) {
    this.name = name;
    this.color = color;
    this.look_ = lookFor(id);
  }

  // ---- what a game sees

  /** Whether they are in the rounds: every person is, and a `bot` that `plays`. */
  plays = false;
  get counts() {
    return !this.isBot || this.plays;
  }
  get isMe() {
    return this === this.game.me;
  }
  get at(): V3 {
    return v3(this.walker ? this.walker.at : this.seen);
  }
  get turn() {
    const turn = this.walker ? this.walker.turn : this.seen.turn;
    return Math.round((((turn % 360) + 360) % 360) * 10) / 10;
  }
  get state(): Doing {
    if (this.kept.o) return 'out';
    return this.walker ? this.walker.doing : this.seen.doing;
  }
  get isOut() {
    return !!this.kept.o;
  }
  get team(): 0 | 1 | null {
    return this.game.ruled?.teamOf(this.id) ?? null;
  }
  /** What they are seen in: as they made themselves, in the colour of their team when they are in one. */
  get dressed(): PersonLook {
    const { team } = this;
    if (team === null) return this.look_;
    // All of it, from the shirt to the shoes: from far away, and for whoever tells colours apart badly, one is light and dark together.
    const color = this.game.ruled!.rules!.teams![team];
    return { ...this.look_, main: hexOf(color), other: hexOf(color, -0.17) };
  }
  get holding(): Thing | null {
    return this.game.byId(this.kept.i) ?? null;
  }
  get riding(): Thing | null {
    return this.game.byId(this.kept.r?.[0]) ?? null;
  }
  get(name: string, other?: number): number;
  get(name: string, other: string): string;
  get(name: string, other: boolean): boolean;
  get<T extends Value>(name: string, other: T): T;
  get(name: string, other: Value = 0): Value {
    return this.kept.v?.[name] ?? other;
  }
  set(name: string, value: Value | undefined) {
    if (!this.game.does(this, 'set', name, value ?? null)) return;
    const v = { ...this.kept.v };
    if (value === undefined || value === null) delete v[name];
    else v[name] = value;
    this.keep({ v });
  }
  add(name: string, much = 1) {
    if (!this.game.can('add', much) || !this.game.does(this, 'add', name, much)) return;
    const was = this.kept.v?.[name];
    this.keep({ v: { ...this.kept.v, [name]: (typeof was === 'number' ? was : 0) + much } });
  }
  put(at: Where, turn?: number) {
    if (!this.game.can('put', at, turn ?? 0)) return;
    const to = this.game.above(this.game.where(at));
    if (!this.game.does(this, 'put', to, turn ?? null)) return;
    this.game.stand(this);
    this.walker!.put({ x: to[0], y: to[1], z: to[2] }, turn ?? this.walker!.turn);
    this.puts++;
    this.settle();
    // They were on their way back to where they had got to, and now they are here.
    if (this.isMe) this.game.stays();
  }
  push(by: V3) {
    if (!this.game.can('push', by)) return;
    if (!this.game.does(this, 'push', by)) return;
    this.game.stand(this);
    this.walker!.push({ x: by[0], y: by[1], z: by[2] });
  }
  dive() {
    if (this.game.how.tumbles && !this.game.holds && this.game.does(this, 'dive')) this.walker?.dive();
  }
  tumble(seconds = 0.9) {
    if (this.game.how.tumbles && this.game.can('tumble', seconds) && this.game.does(this, 'tumble', seconds)) this.walker?.tumble(seconds);
  }
  carry(at: Where, seconds = 1.2, high = 1.5) {
    if (!this.game.can('carry', at, seconds, high)) return;
    const to = this.game.above(this.game.where(at));
    if (!this.game.does(this, 'carry', to, seconds, high)) return;
    this.game.stand(this);
    this.game.riding.out(this);
    if (this.kept.s) this.keep({ s: undefined });
    this.walker!.carry({ x: to[0], y: to[1], z: to[2] }, seconds, high);
  }
  /** A friend pulls them up from the edge that they hang from. */
  lifted() {
    if (this.game.does(this, 'lift')) this.walker?.lifted();
  }
  say(words: Words) {
    this.game.say(this, this.game.words(words));
  }
  tell(words: Words, seconds = 3) {
    this.game.message(words, { seconds, to: this });
  }
  play(move: Move) {
    this.game.play(this, move);
  }
  mood(is: Mood) {
    this.game.mood(this, is);
  }
  hold(which: Which) {
    const it = typeof which === 'string' ? this.game.item(which) : (which as Item);
    if (!it || !this.game.does(this, 'hold', it.id)) return;
    this.game.hold(this, it);
  }
  drop() {
    if (this.game.does(this, 'drop')) this.game.letGo(this, false);
  }
  out() {
    if (this.kept.o || !this.game.does(this, 'out')) return;
    this.game.stand(this);
    this.game.riding.out(this);
    this.keep({ o: 1 });
    this.game.fire('out', null, this);
  }
  back() {
    if (!this.kept.o || !this.game.does(this, 'back')) return;
    this.keep({ o: undefined });
    this.again();
  }
  again() {
    if (this.game.does(this, 'again')) this.game.again(this);
  }
  /** Back to where they began, and whatever they had reached is forgotten: another round. */
  home_() {
    if (!this.game.does(this, 'home')) return;
    this.keep({ c: undefined });
    this.game.again(this);
  }
  get fast() {
    return this.kept.f ?? 1;
  }
  set fast(v: number) {
    if (this.game.can('fast', v) && this.game.does(this, 'fast', v)) this.keep({ f: held(v, 0, 5) });
  }
  get high() {
    return this.kept.h ?? 1;
  }
  set high(v: number) {
    if (this.game.can('high', v) && this.game.does(this, 'high', v)) this.keep({ h: held(v, 0, 10) });
  }
  get size() {
    return this.kept.z ?? 1;
  }
  set size(v: number) {
    if (this.game.can('size', v) && this.game.does(this, 'size', v)) this.keep({ z: held(v, 0.3, 4) });
  }
  get look(): PersonLook {
    return this.look_;
  }
  portrait(): Promise<string> {
    return this.game.face.portrait(writeLook(this.look_));
  }
  set look(look: PersonLook) {
    const text = writeLook(look);
    if (this.game.does(this, 'look', text)) this.keep({ l: text });
  }

  // ---- what the game does with them

  /** Something of theirs is another thing: it is used at once, and told to the others. */
  keep(more: Kept) {
    const next: Kept = { ...this.kept, ...more };
    for (const k of Object.keys(next) as (keyof Kept)[]) if (next[k] === undefined || ((k === 'f' || k === 'h' || k === 'z') && next[k] === 1)) delete next[k];
    this.wear(next);
    this.game.told(this);
  }
  /** What is known of them now, from here or from their own phone. */
  wear(said: unknown) {
    const v = readKept(said);
    if (!v) return;
    const was = this.kept;
    this.kept = v;
    if (v.l !== was.l) this.look_ = readLook(v.l, lookFor(this.id));
    const w = this.walker;
    if (w) {
      w.fast = held(v.f, 0, 5);
      w.high = held(v.h, 0, 10);
      w.size = held(v.z, 0.3, 4);
    }
    if (v.l !== was.l || v.z !== was.z || v.i !== was.i || v.o !== was.o || v.r?.[0] !== was.r?.[0] || v.s !== was.s) this.game.face.change(this);
    this.game.changed(this, was);
  }
  /** Drawn where they are, and not on the way there. */
  settle() {
    const w = this.walker;
    if (!w) return;
    Object.assign(this.was, { ...w.at, turn: w.turn });
    Object.assign(this.seen, { ...w.at, turn: w.turn, vx: 0, vy: 0, vz: 0 });
  }
  /** From now on this phone moves them. */
  begin(walker: Walker) {
    this.walker = walker;
    walker.fast = this.fast;
    walker.high = this.high;
    walker.size = this.size;
  }
  /** Another phone does. */
  stop() {
    const w = this.walker;
    if (!w) return;
    if (w.body !== NOWHERE) this.game.physics.drop(w.body);
    this.walker = null;
  }

  /** What the others are told of how they go. */
  moment(): number[] {
    const w = this.walker!;
    const { ground } = w;
    const on = this.kept.r ? this.game.byId(this.kept.r[0]) : ground ? this.game.bodies.get(ground.body) : undefined;
    const moves = on && on.kind === 'moved' && on.number >= 0 && !on.leapt;
    const it = moves ? from(w.at, w.v, w.turn, on.is) : { at: w.at, v: w.v, turn: w.turn };
    return pack({ t: this.game.time, ...it.at, turn: it.turn, vx: it.v.x, vy: it.v.y, vz: it.v.z, doing: this.state, on: moves ? on.number : -1, put: this.puts, floor: Math.max(0, w.at.y - this.game.floorUnder(w.at, w.body)) });
  }
  hear(v: unknown) {
    const m = unpack(v);
    if (m) this.track.push(m, this.game.clockNow);
  }

  /** Where they are in this picture. `much`: between the last step and this one. */
  see(now: number, much: number, dt: number) {
    const { seen, was } = this;
    const w = this.walker;
    if (w) {
      const lift = w.lift;
      seen.x = was.x + (w.at.x - was.x) * much;
      seen.y = was.y + (w.at.y + lift - was.y) * much;
      seen.z = was.z + (w.at.z - was.z) * much;
      seen.turn = was.turn + ((((w.turn - was.turn) % 360) + 540) % 360 - 180) * much;
      seen.vx = w.v.x;
      seen.vy = w.ground ? 0 : w.v.y;
      seen.vz = w.v.z;
      seen.doing = this.state;
    } else {
      const m = this.track.read(now, (on) => this.game.carrier(on));
      if (m) Object.assign(seen, m);
    }
    const gone = this.away ? 1 : 0;
    seen.gone += (gone - seen.gone) * Math.min(1, dt * 3);
  }
}

export const NOWHERE = 0xffffffff;
export { DOINGS, PACE };
