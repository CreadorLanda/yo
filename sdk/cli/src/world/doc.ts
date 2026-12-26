import { MOST, readWorld, writeWorld, type Finding, type Land, type Rules, type Sky, type Thing, type WorldFile } from '../../../world/src/format.ts';
import type { V3 } from '../../../world/src/piece.ts';
import { PIECES } from '../../../world/src/pieces/index.ts';
import { between, cutOut, differs, merged, putIn, same, type Change, type Rect, type Rest, type Start } from './change.ts';
import { asksFirst, Kept } from './kept.ts';

/** What was done, for the words of "undo". The Studio has a name for each one. */
export type StepName =
  | 'put'
  | 'move'
  | 'turn'
  | 'grow'
  | 'copy'
  | 'remove'
  | 'color'
  | 'option'
  | 'does'
  | 'name'
  | 'group'
  | 'lock'
  | 'shape'
  | 'paint'
  | 'water'
  | 'land'
  | 'air'
  | 'rules'
  | 'start'
  | 'fix'
  | 'outside';

type Step = { name: StepName; changes: Change[]; before: readonly string[]; after: readonly string[]; joins?: string; at: number };

/** A step that goes on: which change is about which thing, and how the ground was. */
type Open = Step & { was: Map<string, number>; land?: { of: Land; heights: Float32Array; paint: Uint8Array; heightsIn: Rect | null; paintIn: Rect | null } };

/** What is another one since the last time that somebody was told. */
export type News = {
  /** Things that were put, changed or taken away. */
  things: ReadonlySet<string>;
  /** Points of the ground that have another height or another kind. */
  ground: Rect | null;
  /** The land itself is another one, or its water. */
  land: boolean;
  /** The name, the air or where people begin. */
  rest: boolean;
  chosen: boolean;
};

/** Changes of the same kind this close together, like presses of an arrow, are one step. */
const JOINS_WITHIN = 900;
/** Where people begin is chosen and moved as a thing is: this and its number is its name. */
export const START = '@';
export const startOf = (id: string): number => (id.startsWith(START) ? Number(id.slice(1)) : -1);

const round = (v: number, much: number) => {
  const r = Math.round(v * much) / much;
  return r === 0 ? 0 : r;
};
const three = (v: V3, much: number): V3 => [round(v[0], much), round(v[1], much), round(v[2], much)];
/** As it would be read from the file, with no more figures than a person would write. */
export function tidy(t: Thing): Thing {
  const out: Record<string, unknown> = { id: t.id, piece: t.piece, at: three(t.at, 100) };
  const turn = round((((t.turn ?? 0) % 360) + 360) % 360, 10) % 360;
  if (turn) out.turn = turn;
  if (t.tilt && (round(t.tilt[0], 10) || round(t.tilt[1], 10))) out.tilt = [round(t.tilt[0], 10), round(t.tilt[1], 10)];
  const s = typeof t.size === 'number' ? ([t.size, t.size, t.size] as V3) : t.size;
  if (s) {
    const [x, y, z] = s.map((v) => round(Math.min(20, Math.max(0.1, v)), 100));
    if (x !== y || y !== z) out.size = [x, y, z];
    else if (x !== 1) out.size = x;
  }
  for (const k of ['color', 'name', 'tags', 'with', 'does', 'still', 'ghost', 'guide', 'group', 'locked'] as const) {
    const v = t[k];
    if (v === undefined || v === '' || (k === 'still' && v === true) || (k !== 'still' && v === false)) continue;
    if (typeof v === 'object' && !Object.keys(v).length) continue;
    out[k] = v;
  }
  // What moves by itself cannot also fall and roll, and the file does not say that it does.
  const { move, spin, swing } = t.does ?? {};
  if (move || spin || swing) delete out.still;
  return out as unknown as Thing;
}

/**
 * What the rules count may come from the pieces themselves, as a coin gives its own. For the rest nothing is asked of them: a
 * piece that this kit does not have is still a thing that somebody put there.
 */
function read(text: string) {
  const it = readWorld(text);
  if (text.includes('"rules"')) it.world.rules = readWorld(text, PIECES).world.rules;
  return it;
}

/** The first thing that is wrong with a text when it is no world at all, and nothing can be made of it. */
const BROKEN = ['json.broken', 'file.big', 'file.kind'];

/**
 * A world that is being made: what is in it, what is chosen, and every step that led there. It knows nothing of screens or
 * files. Whatever is done between `begin` and `end` is one step; outside of them each change is one.
 */
export class Doc {
  private list: Thing[] = [];
  private places: Map<string, number> | null = null;
  private rest!: Rest;
  private ground!: Land | null;
  private steps: Step[] = [];
  /** How many of the steps are done. Those after it can be done again. */
  private done = 0;
  /** The text of the file after so many steps, where it was not written by this editor. */
  private readonly texts = new Map<number, string>();
  private written: string | null = null;
  private open: Open | null = null;
  private depth = 0;
  private readonly ears = new Set<(news: News) => void>();
  private picked: ReadonlySet<string> = new Set();
  /** The last text of the file that was a world: what is on the disk, unless it is broken now. */
  disk: string;
  /** What is in the file now is no world, and why. Nothing is written over it until somebody says so. */
  broken: Finding | null = null;
  /** It can be read, but not all of it as it was meant. Nothing is written until somebody says so. */
  asks: Finding | null = null;
  private allowed = false;
  private kept: Kept | null = null;
  /** Hears that there is no room for one more thing. */
  full: (() => void) | null = null;

  constructor(
    text: string,
    private readonly clock: () => number = () => Date.now(),
    private readonly luck: () => number = Math.random,
  ) {
    this.disk = text;
    const { world, findings } = read(text);
    this.broken = findings.find((f) => BROKEN.includes(f.rule)) ?? null;
    this.take(world);
    this.asks = asksFirst(findings);
    if (!this.broken) this.kept = new Kept(text, world);
    this.texts.set(0, text);
  }
  /** Whoever builds knows what `asks` says, and wants it written all the same. */
  allow(): void {
    this.allowed = true;
    this.asks = null;
    this.tell({});
  }
  private take(world: WorldFile) {
    this.list = [...world.things];
    this.places = null;
    this.rest = { name: world.name, sky: world.sky, starts: world.starts, rules: world.rules };
    this.ground = world.land;
  }

  // ---- what is in it

  get things(): readonly Thing[] {
    return this.list;
  }
  get world(): WorldFile {
    return { ...this.rest, land: this.ground, things: this.list };
  }
  get name(): string {
    return this.rest.name;
  }
  get sky(): Sky {
    return this.rest.sky;
  }
  get rules(): Rules | undefined {
    return this.rest.rules;
  }
  /** Changes some of the sentences that say how it is played. Undefined takes one away. */
  setRules(more: Partial<Rules>): void {
    const next = Object.fromEntries(Object.entries({ ...this.rest.rules, ...more }).filter(([, v]) => v !== undefined)) as Rules;
    this.set({ rules: Object.keys(next).length ? next : undefined }, 'rules');
  }
  get starts(): readonly Start[] {
    return this.rest.starts;
  }
  get land(): Land | null {
    return this.ground;
  }
  private where(id: string): number {
    this.places ??= new Map(this.list.map((t, i) => [t.id, i]));
    return this.places.get(id) ?? -1;
  }
  thing(id: string): Thing | undefined {
    return this.list[this.where(id)];
  }
  /** The text of the file with all of this in it. */
  get text(): string {
    return (this.written ??= (this.open ? undefined : this.texts.get(this.done)) ?? this.kept?.write(this.world) ?? writeWorld(this.world));
  }
  /** Something here is not on the disk yet. */
  get waits(): boolean {
    return !this.broken && !this.asks && !this.open && this.text !== this.disk;
  }
  /** Something short that no other thing is called. Not the next number: two people who add things at the same time would both have it. */
  fresh(): string {
    for (;;) {
      const id = Math.floor(this.luck() * 36 ** 4)
        .toString(36)
        .padStart(4, '0');
      if (this.where(id) < 0 && !this.open?.was.has(id) && !this.kept?.isTaken(id)) return id;
    }
  }
  hear(ear: (news: News) => void): () => void {
    this.ears.add(ear);
    return () => this.ears.delete(ear);
  }
  /** While many things are put at once, what was said of them waits here to be said once. */
  private hush: Set<string> | null = null;
  private tell(news: Partial<News>) {
    this.version++;
    if (this.hush && news.things) {
      for (const id of news.things) this.hush.add(id);
      return;
    }
    const all: News = { things: NONE, ground: null, land: false, rest: false, chosen: false, ...news };
    for (const ear of [...this.ears]) ear(all);
  }
  /** Another number each time that something here is another thing. */
  version = 0;

  // ---- what is chosen

  get chosen(): ReadonlySet<string> {
    return this.picked;
  }
  /** What is chosen and is in the world, in the order of the file. */
  get chosenThings(): Thing[] {
    return this.picked.size > 40 ? this.list.filter((t) => this.picked.has(t.id)) : [...this.picked].flatMap((id) => this.thing(id) ?? []);
  }
  choose(ids: Iterable<string>): void {
    const next = new Set([...ids].filter((id) => this.isThere(id)));
    if (next.size === this.picked.size && [...next].every((id) => this.picked.has(id))) return;
    this.picked = next;
    this.tell({ chosen: true });
  }
  isThere(id: string): boolean {
    const n = startOf(id);
    return n >= 0 ? n < this.rest.starts.length : this.where(id) >= 0;
  }

  /** How many more things fit. What is in the file and cannot be read has its place too. */
  get room(): number {
    return MOST.things - this.list.length - (this.kept?.more ?? 0);
  }

  // ---- changing it

  /** Whatever comes until `end` is one step. With the same `joins`, and soon after the last one, it goes on being that one. */
  begin(name: StepName, joins?: string): void {
    if (this.depth++) return;
    this.open = { name, changes: [], before: [...this.picked], after: [], joins, at: this.clock(), was: new Map() };
  }
  /** Closes the step. Answers whether anything was done in it. */
  end(): boolean {
    if (!this.depth || --this.depth) return false;
    const step = this.settle();
    if (!step) return false;
    // Only the last thing that was done goes on, and only when nothing was undone since.
    const last = this.done === this.steps.length ? this.steps[this.done - 1] : undefined;
    if (last && step.joins && last.joins === step.joins && step.at - last.at < JOINS_WITHIN && !this.texts.has(this.done)) {
      last.changes = joined(last.changes, step.changes);
      last.after = step.after;
      last.at = step.at;
    } else {
      this.steps.length = this.done;
      for (const n of [...this.texts.keys()]) if (n > this.done) this.texts.delete(n);
      this.steps.push(step);
      this.done++;
    }
    this.written = null;
    this.tell({});
    return true;
  }
  /** As it was before the step began. */
  cancel(): void {
    if (!this.depth) return;
    this.depth = 0;
    const it = this.settle();
    if (it) this.apply([...it.changes].reverse(), 'was', it.before);
  }
  /** All of what `how` does, as one step. */
  step(name: StepName, how: () => void, joins?: string): boolean {
    this.begin(name, joins);
    try {
      how();
    } catch (e) {
      this.cancel();
      throw e;
    }
    return this.end();
  }
  /** What the open step comes to, without what was done and then done back. */
  private settle(): Step | null {
    const it = this.open!;
    this.open = null;
    this.written = null;
    this.shut(it);
    it.changes = it.changes.filter((c) => c.what === 'heights' || c.what === 'paint' || !same(c.was, c.is));
    const { name, changes, before, joins, at } = it;
    return changes.length ? { name, changes, before, after: [...this.picked], joins, at } : null;
  }
  private does(name: StepName, how: () => void): void {
    if (this.depth) how();
    else this.step(name, how);
  }
  private note(change: Change): void {
    const open = this.open!;
    this.written = null;
    if (change.what === 'thing') {
      const n = open.was.get(change.id);
      const last = n === undefined ? undefined : (open.changes[n] as Extract<Change, { what: 'thing' }>);
      // The same thing, changed again: where it began and how it is now are enough.
      if (last?.is && change.was && change.is) return void (last.is = change.is);
      open.was.set(change.id, open.changes.push(change) - 1);
    } else if (change.what === 'rest') {
      const last = open.changes.find((c) => c.what === 'rest');
      if (!last) return void open.changes.push(change);
      last.was = { ...change.was, ...last.was };
      last.is = { ...last.is, ...change.is };
    } else open.changes.push(change);
  }

  /** Puts something in the world, or changes what has this `id`. `at`: its place in the list, which is the last one when it is not said. */
  put(it: Thing, name: StepName = 'put', at?: number): void {
    const t = tidy(it);
    const here = this.where(t.id);
    if (here >= 0 && same(this.list[here], t)) return;
    // More than this and neither the game nor the next opening would have them.
    if (here < 0 && this.room <= 0) return void this.full?.();
    this.does(name, () => {
      if (here < 0) {
        const n = at ?? this.list.length;
        this.note({ what: 'thing', id: t.id, at: n, was: null, is: t });
        this.list.splice(n, 0, t);
        if (n === this.list.length - 1) this.places?.set(t.id, n);
        else this.places = null;
      } else {
        this.note({ what: 'thing', id: t.id, at: here, was: this.list[here], is: t });
        this.list[here] = t;
      }
      this.tell({ things: new Set([t.id]) });
    });
  }
  /** Many at once are told once, for whoever draws them. */
  putAll(all: Iterable<Thing>, name: StepName = 'put'): void {
    this.does(name, () => {
      if (this.hush) return void [...all].forEach((t) => this.put(t, name));
      const told = (this.hush = new Set<string>());
      try {
        for (const t of all) this.put(t, name);
      } finally {
        this.hush = null;
        if (told.size) this.tell({ things: told });
      }
    });
  }
  /** `id` was made out of `of`, which may have more in the file than what is known of it. */
  like(id: string, of: string): void {
    if (this.thing(id)?.piece === this.thing(of)?.piece) this.kept?.like(id, of);
  }
  remove(ids: Iterable<string>): void {
    const all = [...new Set(ids)];
    const gone = all.map((id) => this.where(id)).filter((i) => i >= 0);
    const starts = all.map(startOf).filter((n) => n >= 0 && n < this.rest.starts.length);
    if (!gone.length && !starts.length) return;
    this.does('remove', () => {
      const told = new Set<string>();
      for (const i of gone.sort((a, b) => b - a)) {
        const it = this.list[i];
        this.note({ what: 'thing', id: it.id, at: i, was: it, is: null });
        this.list.splice(i, 1);
        told.add(it.id);
      }
      this.places = null;
      if (starts.length) this.set({ starts: this.rest.starts.filter((_, i) => !starts.includes(i)) }, 'start');
      if (told.size) this.tell({ things: told });
      this.choose([...this.picked].filter((id) => !all.includes(id)));
    });
  }
  set(more: Partial<Rest>, name: StepName = 'air'): void {
    const was = Object.fromEntries(Object.keys(more).map((k) => [k, this.rest[k as keyof Rest]])) as Partial<Rest>;
    if (same(was, more)) return;
    this.does(name, () => {
      this.note({ what: 'rest', was, is: more });
      this.rest = { ...this.rest, ...more };
      this.tell({ rest: true });
    });
  }
  /** Another ground, or none. */
  setLand(land: Land | null, name: StepName = 'land'): void {
    if (land === this.ground) return;
    this.does(name, () => {
      this.shut(this.open!);
      // Of several in one step, only the first one that was there matters.
      const open = this.open!;
      const last = open.changes.findLast((c) => c.what !== 'thing' && c.what !== 'rest');
      if (last?.what === 'land') {
        last.is = land;
        this.written = null;
      } else this.note({ what: 'land', was: this.ground, is: land });
      this.ground = land;
      this.tell({ land: true });
    });
  }
  /** What was done to the ground is written down, before the step ends or the ground is another one. */
  private shut(open: Open): void {
    if (!open.land) return;
    const { of, heights, paint, heightsIn, paintIn } = open.land;
    open.land = undefined;
    for (const [what, was, within] of [
      ['heights', heights, heightsIn],
      ['paint', paint, paintIn],
    ] as const) {
      if (!within) continue;
      // Kept in whole centimetres, as they will be read again. While the brush goes on they are not, or its soft edge would never rise.
      putIn(of, what, within, cutOut(of, what, within));
      const rect = differs(of, what, was, within);
      if (rect) open.changes.push({ what, rect, was: cutOut({ ...of, [what]: was }, what, rect), is: cutOut(of, what, rect) } as Change);
    }
  }
  /**
   * Changes points of the ground where they are. `how` gets the arrays of the land, how they were when the step began, and says
   * which points it touched.
   */
  shape(what: 'heights' | 'paint', how: (land: Land, before: { heights: Float32Array; paint: Uint8Array }) => Rect | null): void {
    const land = this.ground;
    if (!land) return;
    this.does(what === 'paint' ? 'paint' : 'shape', () => {
      const open = this.open!;
      open.land ??= { of: land, heights: land.heights.slice(), paint: land.paint.slice(), heightsIn: null, paintIn: null };
      const got = how(land, open.land);
      if (!got) return;
      const n = land.cells;
      const rect: Rect = [Math.max(0, got[0]), Math.max(0, got[1]), Math.min(n, got[2]), Math.min(n, got[3])];
      if (rect[0] > rect[2] || rect[1] > rect[3]) return;
      const key = what === 'heights' ? 'heightsIn' : 'paintIn';
      open.land[key] = both(open.land[key], rect);
      this.written = null;
      this.tell({ ground: rect });
    });
  }

  // ---- back and forth

  get canUndo(): StepName | null {
    return this.done ? this.steps[this.done - 1].name : null;
  }
  get canRedo(): StepName | null {
    return this.steps[this.done]?.name ?? null;
  }
  undo(): boolean {
    if (this.open || !this.done) return false;
    const it = this.steps[--this.done];
    this.apply([...it.changes].reverse(), 'was', it.before);
    return true;
  }
  redo(): boolean {
    if (this.open || this.done === this.steps.length) return false;
    const it = this.steps[this.done++];
    this.apply(it.changes, 'is', it.after);
    return true;
  }
  private apply(changes: readonly Change[], to: 'was' | 'is', chosen: readonly string[]): void {
    const from = to === 'is' ? 'was' : 'is';
    const things = new Set<string>();
    let [land, rest] = [false, false];
    let rect: Rect | null = null;
    this.places = null;
    for (const c of changes) {
      switch (c.what) {
        case 'thing': {
          things.add(c.id);
          const [was, is] = [c[from], c[to]];
          if (!is) this.list.splice(c.at, 1);
          else if (!was) this.list.splice(c.at, 0, is);
          else this.list[c.at] = is;
          break;
        }
        case 'rest':
          this.rest = { ...this.rest, ...c[to] };
          rest = true;
          break;
        case 'land':
          this.ground = c[to];
          land = true;
          break;
        default:
          putIn(this.ground!, c.what, c.rect, c[to]);
          rect = both(rect, c.rect);
      }
    }
    this.written = null;
    const was = this.picked;
    this.picked = new Set(chosen.filter((id) => this.isThere(id)));
    this.tell({ things, ground: land ? null : rect, land, rest, chosen: !same([...was], [...this.picked]) });
  }

  // ---- the file

  /** What is written now is on the disk. */
  saved(text: string): void {
    this.disk = text;
    this.broken = null;
  }
  /**
   * The file is another one, and it was not this editor that wrote it. What was done there comes in as one step, which can be
   * undone, and what was done here and not written yet stays. Answers whether anything changed.
   */
  outside(text: string): boolean {
    if (text === this.disk && !this.broken) return false;
    const { world: theirs, findings } = read(text);
    this.broken = findings.find((f) => BROKEN.includes(f.rule)) ?? null;
    if (this.broken) {
      this.tell({});
      return false;
    }
    this.asks = this.allowed ? null : asksFirst(findings);
    // Somebody is in the middle of a gesture: it ends here, and nothing of it is lost.
    while (this.depth) this.end();
    const mine = this.world;
    const waits = this.text !== this.disk;
    const next = waits ? merged(read(this.disk).world, mine, theirs) : theirs;
    this.disk = text;
    this.kept = new Kept(text, theirs, this.kept ?? undefined);
    this.written = null;
    if (this.text === text) {
      this.tell({});
      return false;
    }
    const changes = between(mine, next);
    this.steps.length = this.done;
    for (const n of [...this.texts.keys()]) if (n > this.done) this.texts.delete(n);
    // The same world in other letters is no step: there is nothing in it to undo.
    if (changes.length) {
      this.steps.push({ name: 'outside', changes, before: [...this.picked], after: [...this.picked], at: this.clock() });
      this.done++;
    }
    if (!waits) this.texts.set(this.done, text);
    this.apply(changes, 'is', [...this.picked]);
    return changes.length > 0;
  }
}

const NONE: ReadonlySet<string> = new Set();
const both = (a: Rect | null, b: Rect): Rect => (a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : b);

/** Two steps as one: a thing that is in both begins where the first one found it. */
function joined(a: Change[], b: Change[]): Change[] {
  const out = [...a];
  const where = new Map(out.map((c, i) => [c.what === 'thing' ? c.id : c.what, i]));
  for (const c of b) {
    const i = where.get(c.what === 'thing' ? c.id : c.what);
    const last = i === undefined ? undefined : out[i];
    if (c.what === 'thing' && last?.what === 'thing' && last.is && c.was && c.is) out[i!] = { ...last, is: c.is };
    else if (c.what === 'rest' && last?.what === 'rest') out[i!] = { what: 'rest', was: { ...c.was, ...last.was }, is: { ...last.is, ...c.is } };
    else out.push(c);
  }
  return out;
}
