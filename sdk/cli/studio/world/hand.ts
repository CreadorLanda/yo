import { Vector3 } from 'three';
import type { Thing } from '../../../world/src/format.ts';
import type { V3 } from '../../../world/src/piece.ts';
import { standsOf } from '../../../world/src/stands.ts';
import type { Rect } from '../../src/world/change.ts';
import { START, startOf, type StepName } from '../../src/world/doc.ts';
import { BRUSH, dab, heightNear, paint, ramp, slopeOf } from '../../src/world/ground.ts';
import { MIXES, throwOver } from '../../src/world/nature.ts';
import { leaning } from '../../src/world/space.ts';
import { cut, grownBy, heldOf, middleOf, movedBy, nextCheck, paste, putHeld, turnedBy, withGroups, type Held } from '../../src/world/things.ts';
import { joins, opens } from '../../src/world/wrong.ts';
import { store } from '../store.ts';
import { lang, now, work } from './work.ts';

/**
 * What a hand does in the world: takes things and puts them down, shapes the ground, and turns the world to see it from
 * another side. Every gesture is one step, and Escape in the middle of it is as if it had never been.
 */

/** The snapping: metres along the ground and up, degrees, and how many times as large. */
export const STEP = { along: 0.5, up: 0.25, turn: 15, size: 0.1 };
/** So many points of the screen before a press is a drag. */
const DRAGS = 4;
/** Higher than this over what is under it, something floats, and stays at its height when it is moved. */
const FLOATS = 1.6;

const snap = (v: number, by: number, yes: boolean) => (yes ? Math.round(v / by) * by : v);
const v3 = (v: Vector3): V3 => [v.x, v.y, v.z];

/** What is shown beside the pointer or over the world while a gesture goes on. */
export type Shown = {
  /** A number or a word beside the pointer. */
  chip: { x: number; y: number; text: string; wrong?: boolean } | null;
  box: { x: number; y: number; w: number; h: number } | null;
  /** The brush, on the ground. */
  ring: { at: V3; r: number } | null;
};
export const shown = store<Shown>({ chip: null, box: null, ring: null });

type Press = { x: number; y: number; id: string | null; shift: boolean; alt: boolean };
type Lifted = Held & { lift: number; stands: boolean };
type Going =
  | { kind: 'press'; press: Press }
  | { kind: 'box'; press: Press; was: ReadonlySet<string> }
  | { kind: 'move'; lead: Lifted; all: Lifted[]; foot: { x: number; y: number }; press: Press }
  | { kind: 'turn' | 'pan'; x: number; y: number; around: Vector3 | null; depth: number }
  | { kind: 'stroke'; last: number; from: V3; to: number; stood: { id: string; lift: number }[]; taken: { x: number; z: number; r: number }[]; seed: number; erases: boolean }
  /** From a handle, or from the shelf. */
  | { kind: 'other'; move: (x: number, y: number, e: PointerEvent) => void; end: (put: boolean, e?: PointerEvent) => void };

/** How whatever comes from the shelf will be put down: turned and as large as the last one that was put. */
export const arm = { turn: 0, size: 1 };

export class Hand {
  private going: Going | null = null;
  private pointer: { x: number; y: number; inside: boolean; e: PointerEvent | null } = { x: 0, y: 0, inside: false, e: null };
  private stale = false;
  private space = false;
  private free = false;
  private last: { at: number; id: string | null } = { at: 0, id: null };
  private readonly ends: (() => void)[] = [];

  constructor(private readonly canvas: HTMLElement) {
    const on = <E extends Event>(to: EventTarget, name: string, hear: (e: E) => void, how?: AddEventListenerOptions) => {
      to.addEventListener(name, hear as EventListener, how);
      this.ends.push(() => to.removeEventListener(name, hear as EventListener, how));
    };
    on(canvas, 'pointerdown', (e: PointerEvent) => this.down(e));
    on(window, 'pointermove', (e: PointerEvent) => this.move(e));
    on(window, 'pointerup', (e: PointerEvent) => this.up(e));
    on(window, 'pointercancel', () => this.cancel());
    on(canvas, 'pointerleave', () => {
      this.pointer.inside = false;
      this.stale = true;
    });
    on(canvas, 'contextmenu', (e) => e.preventDefault());
    on(canvas, 'wheel', (e: WheelEvent) => this.wheel(e), { passive: false });
    on(window, 'blur', () => this.letGoOfKeys());
  }
  close() {
    this.cancel();
    this.ends.forEach((end) => end());
  }
  /** Something is on its way, and what is around it keeps quiet. */
  get busy(): boolean {
    return !!this.going && this.going.kind !== 'press';
  }

  private place(e: { clientX: number; clientY: number }): { x: number; y: number } {
    const box = this.canvas.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  }
  private ray(x: number, y: number) {
    const { from, way } = now().view.ray(x, y);
    return { from: v3(from), way: v3(way) };
  }
  /** What is solid under a point of the screen, or how far away the picture is there. */
  private solid(x: number, y: number): Vector3 | null {
    const { from, way } = this.ray(x, y);
    const it = now().space.along(from, way);
    return it && new Vector3(...it.at);
  }
  private chip(text: string | null, wrong = false) {
    const { x, y } = this.pointer;
    shown.set({ chip: text === null ? null : { x, y, text, wrong } });
  }

  // ---- the pointer

  private down(e: PointerEvent) {
    if (work.get().playing || !work.get().file) return;
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.canvas.removeAttribute('data-keys');
    this.canvas.focus({ preventScroll: true });
    if (this.going) return;
    const { x, y } = this.place(e);
    this.pointer = { x, y, inside: true, e };
    this.canvas.setPointerCapture(e.pointerId);
    const { view } = now();
    if (e.button === 2 || e.button === 1 || this.space) {
      const at = this.solid(x, y);
      const depth = at ? at.distanceTo(view.eye.at) : view.eye.far;
      const turns = e.button === 2 && !this.space;
      // Flying, one looks around; standing still, what is under the pointer is looked at from another side.
      const around = view.eye.flies.lengthSq() ? null : at && depth < 160 ? at : view.eye.focus.clone();
      this.going = { kind: turns ? 'turn' : 'pan', x: e.clientX, y: e.clientY, around, depth };
      return;
    }
    if (e.button !== 0) return;
    if (work.get().mode === 'ground') return this.stroke(e);
    if (work.get().armed) return void this.putDown(e.shiftKey);
    this.going = { kind: 'press', press: { x, y, id: this.touches(x, y), shift: e.shiftKey, alt: e.altKey } };
  }
  /** What a hand can take there: what is locked stays where it is. */
  private touches(x: number, y: number): string | null {
    const { view, doc } = now();
    const id = view.pick(x, y);
    return id && !doc.thing(id)?.locked ? id : null;
  }
  private move(e: PointerEvent) {
    if (!work.get().file || work.get().playing) return;
    const { x, y } = this.place(e);
    this.free = e.ctrlKey || e.metaKey;
    const over = e.target instanceof Node && this.canvas.contains(e.target);
    this.pointer = { x, y, inside: over, e };
    this.stale = true;
    const { going } = this;
    if (going?.kind === 'turn') {
      now().view.eye.turn(-(e.clientX - going.x) * 0.28, (e.clientY - going.y) * 0.24, going.around);
      [going.x, going.y] = [e.clientX, e.clientY];
    } else if (going?.kind === 'pan') {
      const h = this.canvas.clientHeight;
      now().view.eye.pan((e.clientX - going.x) / h, (e.clientY - going.y) / h, going.depth);
      [going.x, going.y] = [e.clientX, e.clientY];
    } else if (going?.kind === 'press' && Math.hypot(x - going.press.x, y - going.press.y) > DRAGS) this.drags(going.press);
  }
  private up(e: PointerEvent) {
    const { going } = this;
    if (!going) return;
    this.pointer = { ...this.pointer, ...this.place(e), e };
    if (going.kind === 'other') {
      this.going = null;
      going.end(true, e);
      this.done();
      return;
    }
    if (going.kind === 'press') this.click(going.press);
    else if (going.kind === 'box') shown.set({ box: null });
    else if (going.kind === 'move' || going.kind === 'stroke') {
      this.step();
      const { doc } = now();
      if (going.kind === 'stroke') now().space.hold(NOTHING);
      doc.end();
      if (going.kind === 'move') going.all.length < 8 && going.all.forEach((h) => now().view.land(h.id));
    }
    this.going = null;
    this.done();
  }
  /** Whatever was in the hand is let go, wherever it is. */
  private done() {
    if (!work.get().file) return;
    now().space.hold(NOTHING);
    now().view.held = false;
    work.set({ held: false });
    shown.set({ chip: null, box: null });
    this.stale = true;
  }
  /** Gives up what is going on. Answers whether there was anything. */
  cancel(): boolean {
    const { going } = this;
    this.going = null;
    if (!going) return false;
    if (going.kind === 'other') going.end(false);
    else if (going.kind === 'move' || going.kind === 'stroke') now().doc.cancel();
    else if (going.kind === 'box') now().doc.choose(going.was);
    this.done();
    return true;
  }
  /** Follows the pointer until it is let go, for a handle or a piece of the shelf. */
  follow(e: PointerEvent | React.PointerEvent, move: (x: number, y: number, e: PointerEvent) => void, end: (put: boolean, e?: PointerEvent) => void) {
    this.cancel();
    this.going = { kind: 'other', move, end };
    this.pointer = { ...this.place(e), inside: true, e: this.pointer.e };
  }

  private click({ id, shift }: Press) {
    const { doc, view } = now();
    const twice = performance.now() - this.last.at < 320 && this.last.id === id;
    this.last = { at: performance.now(), id };
    if (!id) {
      if (!shift) doc.choose([]);
      work.set({ inside: null });
      return;
    }
    const group = doc.thing(id)?.group;
    if (twice) {
      // The second one goes into what was put together, and then to what is there.
      if (group && work.get().inside !== group) {
        work.set({ inside: group });
        return doc.choose([id]);
      }
      const at = view.round([id]);
      if (at) view.eye.look(at.middle, Math.max(2, at.r));
      return;
    }
    const ids = this.with(id);
    if (!group || group !== work.get().inside) work.set({ inside: null });
    if (!shift) return doc.choose(ids);
    const next = new Set(doc.chosen);
    const had = next.has(id);
    for (const i of ids) next[had ? 'delete' : 'add'](i);
    doc.choose(next);
  }
  /** It, and those that it was put together with, unless somebody went in among them. */
  private with(id: string): string[] {
    const { doc } = now();
    const group = doc.thing(id)?.group;
    return group && group !== work.get().inside ? withGroups(doc, [id]) : [id];
  }

  // ---- taking things and moving them

  private drags(press: Press) {
    const { doc } = now();
    if (!press.id) {
      this.going = { kind: 'box', press, was: press.shift ? doc.chosen : NOTHING };
      return;
    }
    if (!doc.chosen.has(press.id)) doc.choose(press.shift ? [...doc.chosen, ...this.with(press.id)] : this.with(press.id));
    this.take(press.alt ? 'copy' : 'move');
    let lead = press.id;
    if (press.alt) {
      const at = [...doc.chosen].indexOf(press.id);
      const ids = paste(doc, cut(doc, doc.chosen), [0, 0, 0], now().shapes.pieces);
      lead = ids[Math.max(0, at)] ?? ids[0];
    }
    const all = this.lifted(doc.chosen);
    now().space.hold(new Set(doc.chosen));
    const it = all.find((h) => h.id === lead) ?? all[0];
    if (!it) return void this.cancel();
    this.going = { kind: 'move', lead: it, all, foot: now().view.spot(...it.at), press };
  }
  /** A gesture with things in the hand begins. */
  take(name: StepName) {
    now().doc.begin(name);
    now().view.held = true;
    work.set({ held: true });
  }
  /** How high each one is over what is under it, without the others that are in the hand too. */
  private lifted(ids: ReadonlySet<string>): Lifted[] {
    const { doc, space } = now();
    space.hold(ids);
    return heldOf(doc, ids).map((h) => {
      const under = space.under(h.at[0], h.at[2], h.at[1] + 0.6);
      const water = doc.land?.water ?? -Infinity;
      const lift = h.at[1] - Math.max(under?.at[1] ?? -Infinity, water > h.at[1] - FLOATS ? water : -Infinity);
      const piece = doc.thing(h.id)?.piece;
      const own = piece ? standsOf({ id: piece }) : { on: 'floor', lift: 0 };
      return { ...h, lift, stands: Math.abs(lift - (own.on === 'air' ? 0 : own.lift)) < 0.45 || (own.on === 'air' && lift > -1 && lift < Math.max(FLOATS, own.lift + 0.5)) };
    });
  }
  private moves(going: Extract<Going, { kind: 'move' }>) {
    const { doc, space } = now();
    const { lead, all, foot, press } = going;
    const { x, y } = this.pointer;
    const { from, way } = this.ray(foot.x + x - press.x, foot.y + y - press.y);
    const snaps = work.get().snaps !== this.free;
    let at: V3 | null = null;
    if (lead.stands) {
      const hit = space.along(from, way);
      const water = doc.land?.water;
      if (hit) at = hit.way[1] > 0.3 ? hit.at : [hit.at[0] + hit.way[0] * 0.4, hit.at[1], hit.at[2] + hit.way[2] * 0.4];
      if (typeof water === 'number' && way[1] < 0 && (!at || at[1] < water)) at = onPlane(from, way, water) ?? at;
    }
    at ??= onPlane(from, way, lead.at[1]);
    if (!at) return;
    const [px, pz] = [snap(at[0], STEP.along, snaps), snap(at[2], STEP.along, snaps)];
    const stand = (h: Lifted, sx: number, sz: number, high: number): { y: number; way: V3 } | null => {
      const under = space.under(sx, sz, high);
      const water = doc.land?.water ?? null;
      const piece = doc.thing(h.id)?.piece ?? '';
      if (water !== null && standsOf({ id: piece }).on !== 'floor' && (!under || under.at[1] < water)) return { y: water + h.lift, way: [0, 1, 0] };
      return under && { y: under.at[1] + h.lift, way: under.way };
    };
    const own = lead.stands ? stand(lead, px, pz, at[1] + 0.8) : null;
    const by: V3 = [px - lead.at[0], (own?.y ?? lead.at[1]) - lead.at[1], pz - lead.at[2]];
    putHeld(
      doc,
      all.map((h): Held => {
        const [hx, hz] = [h.at[0] + by[0], h.at[2] + by[2]];
        const on = h === lead ? own : h.stands ? stand(h, hx, hz, h.at[1] + by[1] + 3) : null;
        const leans = on && standsOf({ id: doc.thing(h.id)?.piece ?? '' }).leans;
        return { ...h, at: [hx, on ? on.y : h.at[1] + by[1], hz], ...(leans ? { tilt: leaning(on.way, h.turn) } : {}) };
      }),
      'move',
    );
    this.chip(`${metres(Math.hypot(by[0], by[2]))}`);
  }

  private boxes(going: Extract<Going, { kind: 'box' }>) {
    const { doc, view } = now();
    const { x, y } = this.pointer;
    const { press } = going;
    const box = { x: Math.min(x, press.x), y: Math.min(y, press.y), w: Math.abs(x - press.x), h: Math.abs(y - press.y) };
    shown.set({ box });
    const inside = (at: V3, high: number) => {
      const p = view.spot(at[0], at[1] + high, at[2]);
      return p.front && p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h;
    };
    const ids = doc.things.filter((t) => !t.locked && inside(t.at, ((now().shapes.pieces[t.piece]?.size[1] ?? 1) * (typeof t.size === 'number' ? t.size : (t.size?.[1] ?? 1))) / 2)).map((t) => t.id);
    // Where people begin is only meant when there is nothing else in the box: whoever copies a corner does not want more people.
    if (!ids.length) doc.starts.forEach((s, i) => inside(s.at, 0.8) && ids.push(START + i));
    doc.choose([...going.was, ...withGroups(doc, ids)]);
  }

  // ---- out of the shelf

  /** Where the piece in the hand would stand now. */
  private standing(x = this.pointer.x, y = this.pointer.y): Omit<Thing, 'id'> | null {
    const { armed, snaps } = work.get();
    if (!armed) return null;
    const { space, doc } = now();
    const { from, way } = this.ray(x, y);
    const hit = space.along(from, way);
    const water = doc.land?.water;
    let at: V3 | null = hit ? hit.at : null;
    if (typeof water === 'number' && way[1] < 0 && (!at || at[1] < water)) at = onPlane(from, way, water);
    // With nothing under it, it goes where one would reach with a hand.
    at ??= doc.land ? null : (onPlane(from, way, now().view.eye.focus.y) ?? null);
    if (!at) return null;
    const yes = snaps !== this.free;
    const [px, pz] = [snap(at[0], STEP.along, yes), snap(at[2], STEP.along, yes)];
    const it = space.stand(armed, px, pz, { from: at[1] + 0.8, size: arm.size });
    const place = it ?? { at: [px, at[1], pz] as V3, tilt: undefined };
    const leans = it?.tilt && space.under(px, pz, at[1] + 0.8);
    return { piece: armed, at: place.at, turn: arm.turn, size: arm.size, ...(leans ? { tilt: leaning(leans.way, arm.turn) } : {}) };
  }
  /** Puts down what is in the hand. `more`: and takes another one like it. */
  putDown(more: boolean, x?: number, y?: number): string | null {
    const it = this.standing(x, y);
    if (!it) return null;
    const { doc, view } = now();
    const id = doc.fresh();
    doc.step('put', () => {
      doc.put({ ...it, id });
      begins(id);
      if (!more) doc.choose([id]);
    });
    view.land(id);
    // From here on the keys are for what was put down, and not for the shelf.
    this.canvas.focus({ preventScroll: true });
    if (!more) {
      work.set({ armed: null });
      view.carry(null);
    }
    return id;
  }
  /** A piece is taken off the shelf with the pointer still down, and is let go over the world. */
  pull(e: React.PointerEvent, piece: string) {
    const [x0, y0] = [e.clientX, e.clientY];
    let out = false;
    this.follow(
      e,
      (_x, _y, m) => {
        if (!out && Math.hypot(m.clientX - x0, m.clientY - y0) > 7) {
          out = true;
          work.set({ mode: 'things', armed: piece, held: true });
        }
      },
      (put, m) => {
        if (!out) return;
        if (put && m && this.isOver(m)) this.putDown(false);
        else {
          work.set({ armed: null });
          now().view.carry(null);
        }
      },
    );
  }
  private isOver(e: PointerEvent) {
    const it = document.elementFromPoint(e.clientX, e.clientY);
    return !!it && (it === this.canvas || this.canvas.contains(it));
  }

  // ---- the ground

  private stroke(e: PointerEvent) {
    const { doc, space } = now();
    if (!doc.land) return;
    const at = this.touch();
    if (!at) return;
    const { brush } = work.get();
    doc.begin(brush.tool === 'paint' ? 'paint' : brush.tool === 'sow' ? 'put' : 'shape');
    // What stands on the ground goes up and down with it.
    const stood = brush.tool === 'paint' || brush.tool === 'sow' ? [] : [...doc.things.map((t) => ({ id: t.id, at: t.at })), ...doc.starts.map((s, i) => ({ id: START + i, at: s.at }))].flatMap(({ id, at: p }) => {
      const high = space.height(p[0], p[2]);
      const lift = high === null ? Infinity : p[1] - high;
      return lift > -2 && lift < 1.3 ? [{ id, lift }] : [];
    });
    const taken = brush.tool === 'sow' ? doc.things.map((t) => ({ x: t.at[0], z: t.at[2], r: roomOf(t) })) : [];
    this.going = { kind: 'stroke', last: performance.now(), from: at, to: heightNear(doc.land, doc.land.heights, [at[0], at[2]]), stood, taken, seed: Math.floor(Math.random() * 1e6), erases: e.altKey };
    now().view.held = true;
    work.set({ held: true });
  }
  private touch(): V3 | null {
    const { from, way } = this.ray(this.pointer.x, this.pointer.y);
    return now().space.onLand(from, way);
  }
  private strokes(going: Extract<Going, { kind: 'stroke' }>) {
    const { doc } = now();
    const at = this.touch();
    const { brush } = work.get();
    const t = performance.now();
    const dt = Math.min(0.05, (t - going.last) / 1000);
    going.last = t;
    if (!at || !doc.land) return;
    const spot = [at[0], at[2]] as const;
    let rect: Rect | null = null;
    if (brush.tool === 'sow') return this.sows(going, spot);
    if (brush.tool === 'paint') doc.shape('paint', (land) => paint(land, spot, brush.r, brush.kind));
    else if (brush.tool === 'ramp') {
      const from = [going.from[0], going.from[2]] as const;
      doc.shape('heights', (land, was) => (rect = ramp(land, was.heights, from, spot, brush.r)));
      const steep = slopeOf(doc.land, doc.land.heights, from, spot);
      this.chip(`${Math.round(steep)}°`, steep > 48);
    } else {
      // Shift is a soft hand, whatever the other one does, and Alt does the opposite.
      const e = this.pointer.e;
      const tool = e?.shiftKey ? 'smooth' : e?.altKey && brush.tool === 'up' ? 'down' : e?.altKey && brush.tool === 'down' ? 'up' : brush.tool;
      doc.shape('heights', (land) => (rect = dab(land, { tool, at: spot, r: brush.r, much: brush.much, dt, to: going.to, seed: going.seed })));
    }
    if (rect && going.stood.length) this.follows(going.stood, rect);
  }
  private follows(stood: readonly { id: string; lift: number }[], rect: Rect) {
    const { doc, space } = now();
    const land = doc.land!;
    const cell = land.side / land.cells;
    const at = (v: number) => (v + land.side / 2) / cell;
    const near = heldOf(doc, stood.map((s) => s.id));
    const lifts = new Map(stood.map((s) => [s.id, s.lift]));
    const moved = near.flatMap((h) => {
      const [i, j] = [at(h.at[0]), at(h.at[2])];
      if (i < rect[0] - 2 || i > rect[2] + 2 || j < rect[1] - 2 || j > rect[3] + 2) return [];
      const y = space.height(h.at[0], h.at[2])! + lifts.get(h.id)!;
      return Math.abs(y - h.at[1]) > 0.004 ? [{ ...h, at: [h.at[0], y, h.at[2]] as V3 }] : [];
    });
    if (moved.length) putHeld(doc, moved, 'shape');
  }
  private sows(going: Extract<Going, { kind: 'stroke' }>, at: readonly [number, number]) {
    const { doc } = now();
    const { brush } = work.get();
    if (going.erases) {
      const gone = doc.things.filter((t) => GROWS.test(t.piece) && !t.locked && Math.hypot(t.at[0] - at[0], t.at[2] - at[1]) < brush.r);
      if (gone.length) doc.remove(gone.map((t) => t.id));
      return;
    }
    going.seed++;
    // The strength is how thick it comes; the area says how many that is.
    const many = Math.max(1, Math.round((brush.r * brush.r * brush.much) / 34));
    const more = throwOver(doc.land!, MIXES[brush.mix], { at, r: brush.r, many, seed: going.seed, taken: going.taken });
    // Not all at once, or the first touch would fill all of it with the same luck.
    const some = more.slice(0, Math.max(1, Math.ceil(many / 5)));
    going.taken.splice(going.taken.length - more.length + some.length);
    if (some.length)
      doc.putAll(
        some.map((t) => ({ ...t, id: doc.fresh() })),
        'put',
      );
  }

  // ---- the wheel

  private wheel(e: WheelEvent) {
    e.preventDefault();
    if (work.get().playing || !work.get().file) return;
    const { view, doc } = now();
    // Two fingers on a trackpad come as a wheel that goes by small steps, or sideways. A mouse goes by whole ones.
    const wheelY = (e as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY ?? 0;
    const mouse = e.deltaMode !== 0 || (e.deltaX === 0 && Math.abs(wheelY) >= 120 && Math.abs(wheelY) % 120 === 0);
    const { mode, armed } = work.get();
    if (e.altKey && (armed || doc.chosen.size)) {
      const much = e.deltaY + e.deltaX < 0 ? 1.06 : 1 / 1.06;
      if (armed) arm.size = Math.min(20, Math.max(0.1, arm.size * much));
      else this.grow(much, 'wheel');
      this.stale = true;
      return;
    }
    if (mode === 'ground' && mouse && !e.ctrlKey) {
      this.brush(e.deltaY < 0 ? 1.12 : 1 / 1.12);
      return;
    }
    if (!mouse && !e.ctrlKey) {
      if (e.shiftKey) view.eye.pan(-e.deltaX / this.canvas.clientHeight, -e.deltaY / this.canvas.clientHeight, view.eye.far);
      else view.eye.turn(e.deltaX * 0.22, e.deltaY * 0.18, view.eye.focus.clone());
      return;
    }
    const { x, y } = this.place(e);
    const lines = e.deltaMode === 1 ? 34 : e.deltaMode === 2 ? 400 : 1;
    view.eye.zoom(Math.exp(Math.max(-240, Math.min(240, e.deltaY * lines)) * (e.ctrlKey ? 0.008 : 0.0017)), this.solid(x, y));
  }
  brush(much: number) {
    const { brush } = work.get();
    work.set({ brush: { ...brush, r: Math.min(BRUSH.most, Math.max(BRUSH.least, brush.r * much)) } });
    this.stale = true;
  }

  // ---- what keys and buttons do to what is chosen

  /** Turns what is in the hand, or what is chosen, around its middle. */
  turn(degrees: number, joins = 'turn') {
    if (work.get().armed) {
      arm.turn = (arm.turn + degrees + 360) % 360;
      this.stale = true;
      return;
    }
    const { doc } = now();
    const all = heldOf(doc, doc.chosen);
    if (!all.length) return;
    const next = turnedBy(all, middleOf(all), degrees).map((h) => (all.length === 1 && work.get().snaps ? { ...h, turn: Math.round(h.turn / Math.abs(degrees)) * Math.abs(degrees) } : h));
    doc.step('turn', () => putHeld(doc, next, 'turn'), `${joins} ${[...doc.chosen].join()}`);
  }
  grow(much: number, joins = 'grow') {
    const { doc } = now();
    const all = heldOf(doc, [...doc.chosen].filter((id) => startOf(id) < 0));
    if (all.length) doc.step('grow', () => putHeld(doc, grownBy(all, middleOf(all), much), 'grow'), `${joins} ${[...doc.chosen].join()}`);
  }
  /** A small push, along what is across and what is ahead in the picture. */
  nudge(across: number, up: number, ahead: number, small: boolean) {
    const { doc, view } = now();
    const all = heldOf(doc, doc.chosen);
    if (!all.length) return;
    // The nearest of the four sides of the world, so that right is always right.
    const a = (Math.round((view.eye.ahead - 180) / 90) * Math.PI) / 2;
    const by = small ? 0.1 : STEP.along;
    const [s, c] = [Math.round(Math.sin(a)), Math.round(Math.cos(a))];
    const go: V3 = [(across * c - ahead * s) * by, up * (small ? 0.05 : STEP.up), (-across * s - ahead * c) * by];
    doc.step('move', () => putHeld(doc, movedBy(all, go), 'move'), `nudge ${[...doc.chosen].join()}`);
  }

  // ---- the keys that are held

  fly(code: string, down: boolean): boolean {
    const { eye } = now().view;
    const way = FLIES[code];
    if (!way) return false;
    this.keys[down ? 'add' : 'delete'](code);
    eye.flies.set(0, 0, 0);
    for (const k of this.keys) eye.flies.add(FLIES[k]);
    return true;
  }
  private readonly keys = new Set<string>();
  private letGoOfKeys() {
    this.keys.clear();
    this.space = false;
    if (work.get().file) {
      now().view.eye.flies.set(0, 0, 0);
      now().view.eye.fast = false;
    }
  }
  holdSpace(yes: boolean) {
    this.space = yes;
  }

  // ---- in each picture

  /** Goes on with the gesture, once for each picture however many times the pointer said something. */
  step() {
    const { going, stale } = this;
    this.stale = false;
    if (going?.kind === 'stroke') this.strokes(going);
    if (!stale) return void this.rings();
    if (going?.kind === 'move') this.moves(going);
    else if (going?.kind === 'box') this.boxes(going);
    else if (going?.kind === 'other' && this.pointer.e) going.move(this.pointer.x, this.pointer.y, this.pointer.e);
    const { view } = now();
    const { armed, mode } = work.get();
    const over = this.pointer.inside && (!going || going.kind === 'press' || (going.kind === 'other' && !!armed));
    const it = armed && over && mode === 'things' ? this.standing() : null;
    view.carry(it ? armed : null, it ?? undefined);
    const id = over && !armed && !going && mode !== 'ground' ? this.touches(this.pointer.x, this.pointer.y) : null;
    view.line('over', id ? this.with(id).filter((i) => !now().doc.chosen.has(i)) : []);
    this.canvas.style.cursor = going?.kind === 'pan' || this.space ? 'grabbing' : going?.kind === 'move' ? 'grabbing' : armed ? 'copy' : id ? 'grab' : mode === 'ground' ? 'none' : 'default';
    this.rings();
  }
  private rings() {
    const { mode, brush } = work.get();
    const at = mode === 'ground' && this.pointer.inside && this.going?.kind !== 'turn' && now().doc.land ? this.touch() : null;
    const was = shown.get().ring;
    if (!at && !was) return;
    shown.set({ ring: at && { at, r: brush.r } });
  }
}
const NOTHING: ReadonlySet<string> = new Set();
const GROWS = /^(tree|bush|plant|flower|grass|mushroom|rock|stump|log)/;
const FLIES: Record<string, Vector3> = { KeyW: new Vector3(0, 0, 1), KeyS: new Vector3(0, 0, -1), KeyA: new Vector3(-1, 0, 0), KeyD: new Vector3(1, 0, 0), KeyE: new Vector3(0, 1, 0), KeyQ: new Vector3(0, -1, 0) };

function onPlane(from: V3, way: V3, y: number): V3 | null {
  const t = (y - from[1]) / way[1];
  return Number.isFinite(t) && t > 0 && t < 900 ? [from[0] + way[0] * t, y, from[2] + way[2] * t] : null;
}
/** How much room something takes among what is sown. */
function roomOf(t: Thing): number {
  const [w, , d] = now().shapes.pieces[t.piece]?.size ?? [1, 1, 1];
  const s = typeof t.size === 'number' ? t.size : Math.max(t.size?.[0] ?? 1, t.size?.[2] ?? 1);
  return Math.min(6, (Math.min(w, d) * s) / 2);
}
export const metres = (v: number): string => `${(Math.round(v * 100) / 100).toLocaleString(lang() === 'pt' ? 'pt-PT' : 'en', { maximumFractionDigits: v < 10 ? 2 : 1 })} m`;

/** What a new thing knows from the first moment: its number, and what there is for it to open or to lead to. */
function begins(id: string) {
  const { doc, shapes } = now();
  const { pieces } = shapes;
  const t = doc.thing(id)!;
  const does = shapes.does(t);
  const near = (which: (o: Thing) => boolean) =>
    doc.things
      .filter((o) => o.id !== id && which(o))
      .map((o) => ({ o, far: Math.hypot(o.at[0] - t.at[0], o.at[2] - t.at[2]) }))
      .sort((a, b) => a.far - b.far)[0];
  if (does.check) doc.put({ ...t, does: { ...t.does, check: { n: nextCheck(doc, pieces, new Set([id])) } } });
  else if (does.send && !does.send.to) {
    const other = near((o) => shapes.does(o).send?.to === '');
    if (other) joins(doc, id, other.o.id, pieces, lang());
  } else if (does.button && !does.button.for) {
    const door = near((o) => !!shapes.does(o).opens && !(o.name && doc.things.some((b) => b.does?.button && b.does.button.for === o.name)));
    if (door && door.far < 24) opens(doc, id, door.o.id, pieces, lang());
  }
}
