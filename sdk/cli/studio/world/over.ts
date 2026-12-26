import { Vector3 } from 'three';
import { heightOf } from '../../../world/src/land.ts';
import { spin, turned } from '../../../world/src/physics/index.ts';
import type { Thing } from '../../../world/src/format.ts';
import type { V3 } from '../../../world/src/piece.ts';
import { flies, PACE } from '../../../world/src/walk.ts';
import { startOf } from '../../src/world/doc.ts';
import { hop, isThere, jumps, topOf, type Hop, type Top } from '../../src/world/reach.ts';
import { grownBy, heldOf, middleOf, movedBy, putHeld, setDoes, turnedBy, type Held } from '../../src/world/things.ts';
import { metres, shown, STEP, type Hand } from './hand.ts';
import { now, work } from './work.ts';
import { wordsNow } from './words.ts';

/**
 * What is drawn over the world: the handles, the way that something goes, how far a person jumps, the brush. All of it is in
 * points of the screen and is put in its place in each picture, so it is as sharp and as large from anywhere.
 */
const NS = 'http://www.w3.org/2000/svg';
/** In points of the screen: how long an arm is, and how far around it a finger still finds it. */
const ARM = 82;
const RING = 58;
const { atan2, cos, hypot, PI, sin } = Math;

function el<K extends keyof SVGElementTagNameMap>(name: K, into: Element, attrs: Record<string, string | number> = {}): SVGElementTagNameMap[K] {
  const it = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) it.setAttribute(k, String(v));
  into.append(it);
  return it;
}
const put = (it: Element, attrs: Record<string, string | number>) => {
  for (const [k, v] of Object.entries(attrs)) it.setAttribute(k, typeof v === 'number' ? v.toFixed(1) : v);
};
const show = (it: SVGElement, yes: boolean) => {
  const to = yes ? '' : 'none';
  if (it.style.display !== to) it.style.display = to;
};
const line = (points: readonly { x: number; y: number }[], close = false) => (points.length ? `M${points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}${close ? 'Z' : ''}` : '');

const AXES = [
  { id: 'x', way: [1, 0, 0] as V3 },
  { id: 'y', way: [0, 1, 0] as V3 },
  { id: 'z', way: [0, 0, 1] as V3 },
] as const;
type Axis = (typeof AXES)[number];
type Handle = 'x' | 'y' | 'z' | 'turn' | 'size' | 'way';
const NEAR = 3;

export class Over {
  private readonly arms = new Map<string, { g: SVGGElement; shaft: SVGPathElement; head: SVGPathElement; hit: SVGPathElement }>();
  private readonly handles: SVGGElement;
  private readonly ring: { g: SVGGElement; path: SVGPathElement; hit: SVGPathElement; knob: SVGCircleElement };
  private readonly size: { g: SVGGElement; shaft: SVGPathElement; knob: SVGRectElement };
  private readonly brush: SVGPathElement;
  private readonly links: SVGGElement;
  private readonly way: { g: SVGGElement; path: SVGPathElement; knob: SVGCircleElement };
  private readonly rim: SVGPathElement;
  private readonly hops: { g: SVGGElement; path: SVGPathElement; gap: SVGPathElement; text: SVGTextElement }[];
  /** The handle that is being dragged. The others step aside. */
  private active: Handle | null = null;
  private pivot: V3 = [0, 0, 0];
  private jumps: { ids: string; top: Top | null; near: { it: Hop; good: boolean; high: number }[] } = { ids: '', top: null, near: [] };

  constructor(
    private readonly svg: SVGSVGElement,
    private readonly hand: Hand,
  ) {
    svg.replaceChildren();
    const w = wordsNow();
    this.rim = el('path', svg, { class: 'rim' });
    this.hops = Array.from({ length: NEAR }, () => {
      const g = el('g', svg, { class: 'hop' });
      return { g, path: el('path', g), gap: el('path', g, { class: 'gap' }), text: el('text', g) };
    });
    this.links = el('g', svg, { class: 'links' });
    this.brush = el('path', svg, { class: 'brush' });
    this.handles = el('g', svg, { class: 'handles' });
    const ring = el('g', this.handles, { class: 'turns' });
    this.ring = { g: ring, path: el('path', ring), hit: el('path', ring, { class: 'hit' }), knob: el('circle', ring, { r: 8 }) };
    for (const a of AXES) {
      const g = el('g', this.handles, { class: `arm ${a.id}` });
      this.arms.set(a.id, { g, shaft: el('path', g, { class: 'shaft' }), head: el('path', g, { class: 'head' }), hit: el('path', g, { class: 'hit' }) });
      this.takes(g, w.handles[a.id], (e) => this.along(e, a), (by, small) => (a.id === 'y' ? this.hand.nudge(0, by, 0, small) : this.slide(a, by * (small ? 0.1 : STEP.along))));
    }
    const size = el('g', this.handles, { class: 'grows' });
    this.size = { g: size, shaft: el('path', size), knob: el('rect', size, { width: 17, height: 17, rx: 5 }) };
    this.takes(ring, w.handles.turn, (e) => this.turns(e), (by, small) => this.hand.turn(by * (small ? 1 : STEP.turn)));
    this.takes(size, w.handles.size, (e) => this.grows(e), (by) => this.hand.grow(by > 0 ? 1.1 : 1 / 1.1));
    const way = el('g', svg, { class: 'way' });
    this.way = { g: way, path: el('path', way), knob: el('circle', way, { r: 9 }) };
    this.takes(way, w.handles.way, (e) => this.leads(e), (by, small) => this.stretch(by * (small ? 0.1 : 0.5)));
  }
  /** Taken with a finger, or with the arrows once it has the keyboard. */
  private takes(g: SVGGElement, label: string, down: (e: PointerEvent) => void, press: (by: number, small: boolean) => void) {
    put(g, { role: 'slider', tabindex: '0', 'aria-label': label, 'aria-valuenow': '0' });
    g.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      down(e);
    });
    g.addEventListener('keydown', (e) => {
      const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (!by) return;
      e.stopPropagation();
      e.preventDefault();
      press(by, e.shiftKey);
    });
  }

  // ---- the gestures of each handle

  private begin(which: Handle, name: 'move' | 'turn' | 'grow' | 'does'): Held[] {
    this.active = which;
    this.svg.classList.add('holds');
    this.hand.take(name);
    const { doc, space } = now();
    space.hold(new Set(doc.chosen));
    return heldOf(doc, doc.chosen);
  }
  private readonly end = (put: boolean) => {
    this.active = null;
    this.svg.classList.remove('holds');
    const { doc } = now();
    if (put) doc.end();
    else doc.cancel();
  };
  private snaps(e: PointerEvent) {
    return work.get().snaps !== (e.ctrlKey || e.metaKey);
  }
  private chip(x: number, y: number, text: string, wrong = false) {
    shown.set({ chip: { x, y, text, wrong } });
  }
  /** How far along a line in the world the pointer is. */
  private onLine(at: V3, way: V3, x: number, y: number): number | null {
    const { from, way: ray } = now().view.ray(x, y);
    const [o, d] = [new Vector3(...at), new Vector3(...way)];
    const w = o.clone().sub(from);
    const b = d.dot(ray);
    const k = 1 - b * b;
    if (k < 0.0008) return null;
    return (b * ray.dot(w) - d.dot(w)) / k;
  }
  private along(e: PointerEvent, axis: Axis) {
    const all = this.begin(axis.id, 'move');
    const from = this.pivot;
    const box = this.svg.getBoundingClientRect();
    const t0 = this.onLine(from, axis.way, e.clientX - box.left, e.clientY - box.top) ?? 0;
    const k = axis.id === 'x' ? 0 : axis.id === 'y' ? 1 : 2;
    this.hand.follow(
      e,
      (x, y, m) => {
        const t = this.onLine(from, axis.way, x, y);
        if (t === null) return;
        let by = t - t0;
        // It snaps to the places of the world and not to where it happened to be, so that two things end up side by side.
        if (this.snaps(m)) {
          const step = axis.id === 'y' ? STEP.up : STEP.along;
          const at = all.length === 1 ? all[0].at[k] : from[k];
          by = Math.round((at + by) / step) * step - at;
        }
        const { doc } = now();
        putHeld(doc, movedBy(all, axis.way.map((v) => v * by) as V3), 'move');
        this.chip(x, y, axis.id === 'y' ? wordsNow().up(metres(Math.abs(by)), by >= 0) : metres(Math.abs(by)));
      },
      this.end,
    );
  }
  private slide(axis: Axis, by: number) {
    const { doc } = now();
    doc.step('move', () => putHeld(doc, movedBy(heldOf(doc, doc.chosen), axis.way.map((v) => v * by) as V3), 'move'), `slide ${axis.id} ${[...doc.chosen].join()}`);
  }
  /** Which way from the middle the pointer is, on the ground. */
  private angle(x: number, y: number): number | null {
    const { from, way } = now().view.ray(x, y);
    const [px, py, pz] = this.pivot;
    if (Math.abs(way.y) > 0.05) {
      const t = (py - from.y) / way.y;
      if (t > 0) return (atan2(from.x + way.x * t - px, from.z + way.z * t - pz) * 180) / PI;
    }
    // Seen from its side the ground is a line: then it turns by how far the pointer went across.
    return null;
  }
  private turns(e: PointerEvent) {
    const all = this.begin('turn', 'turn');
    const around = this.pivot;
    const box = this.svg.getBoundingClientRect();
    const [x0, y0] = [e.clientX - box.left, e.clientY - box.top];
    const a0 = this.angle(x0, y0);
    let last = a0 ?? 0;
    let sum = 0;
    this.hand.follow(
      e,
      (x, y, m) => {
        const a = a0 === null ? null : this.angle(x, y);
        if (a === null) sum = (x - x0) * 0.6;
        else {
          sum += ((((a - last) % 360) + 540) % 360) - 180;
          last = a;
        }
        let by = sum;
        if (this.snaps(m)) {
          const was = all.length === 1 ? all[0].turn : 0;
          by = Math.round((was + sum) / STEP.turn) * STEP.turn - was;
        }
        putHeld(now().doc, turnedBy(all, around, by), 'turn');
        this.chip(x, y, `${Math.round(by)}°`);
      },
      this.end,
    );
  }
  private grows(e: PointerEvent) {
    const all = this.begin('size', 'grow').filter((h) => startOf(h.id) < 0);
    const around = this.pivot;
    const box = this.svg.getBoundingClientRect();
    const c = now().view.spot(...around);
    const d0 = Math.max(12, hypot(e.clientX - box.left - c.x, e.clientY - box.top - c.y));
    this.hand.follow(
      e,
      (x, y, m) => {
        let much = Math.max(0.05, hypot(x - c.x, y - c.y) / d0);
        const was = all[0]?.size[1] ?? 1;
        if (this.snaps(m)) much = Math.max(STEP.size, Math.round((was * much) / STEP.size) * STEP.size) / was;
        putHeld(now().doc, grownBy(all, around, much), 'grow');
        this.chip(x, y, `× ${(was * much).toFixed(this.snaps(m) ? 1 : 2)}`);
      },
      this.end,
    );
  }
  /** The end of the way that something goes. */
  private moving(): { t: Thing; by: V3 } | null {
    const { doc, shapes } = now();
    if (doc.chosen.size !== 1) return null;
    const [t] = doc.chosenThings;
    const by = t && (shapes.does(t).move?.by ?? shapes.does(t).opens?.by);
    return by ? { t, by } : null;
  }
  private setWay(t: Thing, by: V3, joins?: string) {
    const { doc, shapes } = now();
    const does = shapes.does(t);
    const tidy = by.map((v) => Math.round(v * 100) / 100) as V3;
    if (does.move) setDoes(doc, [t.id], 'move', { ...does.move, by: tidy }, shapes.pieces, joins);
    else if (does.opens) setDoes(doc, [t.id], 'opens', { ...does.opens, by: tidy }, shapes.pieces, joins);
  }
  private leads(e: PointerEvent) {
    const it = this.moving();
    if (!it) return;
    this.begin('way', 'does');
    const box = this.svg.getBoundingClientRect();
    const q = turned(it.t.turn ?? 0);
    const w = spin(q, { x: it.by[0], y: it.by[1], z: it.by[2] });
    const from: V3 = [it.t.at[0] + w.x, it.t.at[1] + w.y, it.t.at[2] + w.z];
    const [x0, y0] = [e.clientX - box.left, e.clientY - box.top];
    const plane = (x: number, y: number) => {
      const { from: o, way } = now().view.ray(x, y);
      const t = (from[1] - o.y) / way.y;
      return t > 0 && t < 600 ? ([o.x + way.x * t, o.z + way.z * t] as const) : null;
    };
    // Mostly up or down on the screen lifts it, and across goes over the ground, unless Shift says which.
    let kind: 'up' | 'over' | null = null;
    const [p0, h0] = [plane(x0, y0), this.onLine(from, [0, 1, 0], x0, y0) ?? 0];
    const upright = Math.abs(it.by[1]) > hypot(it.by[0], it.by[2]);
    this.hand.follow(
      e,
      (x, y, m) => {
        if (hypot(x - x0, y - y0) > 5) kind ??= Math.abs(y - y0) > Math.abs(x - x0) * 1.2 && (upright || now().view.eye.at.y - from[1] < 60) ? 'up' : 'over';
        const lifts = m.shiftKey ? kind !== 'up' : kind === 'up';
        const snaps = this.snaps(m);
        const to: V3 = [...from];
        if (lifts) to[1] = from[1] + (this.onLine(from, [0, 1, 0], x, y) ?? h0) - h0;
        else {
          const p = plane(x, y);
          if (p && p0) [to[0], to[2]] = [from[0] + p[0] - p0[0], from[2] + p[1] - p0[1]];
        }
        const go = spin({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, { x: to[0] - it.t.at[0], y: to[1] - it.t.at[1], z: to[2] - it.t.at[2] });
        const by = [go.x, go.y, go.z].map((v, i) => (snaps ? Math.round(v / (i === 1 ? STEP.up : STEP.along)) * (i === 1 ? STEP.up : STEP.along) : v)) as V3;
        this.setWay(it.t, by);
        this.chip(x, y, metres(hypot(...by)));
      },
      this.end,
    );
  }
  private stretch(by: number) {
    const it = this.moving();
    if (!it) return;
    const long = hypot(...it.by) || 1;
    this.setWay(it.t, it.by.map((v) => (v / long) * Math.max(0.2, long + by)) as V3, `way ${it.t.id}`);
  }

  // ---- in each picture

  update() {
    const { doc, view } = now();
    const { mode, armed, playing } = work.get();
    const all = playing || armed || mode === 'ground' ? [] : heldOf(doc, doc.chosen);
    const s = shown.get();
    this.brushes(s.ring);
    const moves = !!this.hand.busy && !this.active;
    show(this.handles, all.length > 0 && !moves);
    if (all.length) {
      const single = all.length === 1 ? all[0] : null;
      this.pivot = single ? (view.runs && !this.active ? (view.where(single.id) ?? single.at) : single.at) : middleOf(all);
      if (!moves) this.draw(all);
    }
    this.ways(all);
    this.names();
    this.arches(all);
  }
  private draw(all: readonly Held[]) {
    const { view } = now();
    const [x, y, z] = this.pivot;
    const c = view.spot(x, y, z);
    show(this.handles, c.front);
    if (!c.front) return;
    // As long as this many points of the screen, wherever it is.
    const unit = (c.far * 2 * Math.tan((view.eye.camera.fov * PI) / 360)) / Math.max(1, this.svg.clientHeight);
    const active = this.active;
    for (const a of AXES) {
      const { g, shaft, head, hit } = this.arms.get(a.id)!;
      const k = unit * ARM;
      const p = view.spot(x + a.way[0] * k, y + a.way[1] * k, z + a.way[2] * k);
      const [dx, dy] = [p.x - c.x, p.y - c.y];
      const long = hypot(dx, dy);
      show(g, (!active || active === a.id) && p.front && long > 20);
      const [ux, uy] = [dx / (long || 1), dy / (long || 1)];
      const from = { x: c.x + ux * 13, y: c.y + uy * 13 };
      put(shaft, { d: line([from, { x: p.x - ux * 9, y: p.y - uy * 9 }]) });
      put(hit, { d: line([from, { x: p.x + ux * 8, y: p.y + uy * 8 }]) });
      put(head, { d: line([{ x: p.x + ux * 7, y: p.y + uy * 7 }, { x: p.x - ux * 9 - uy * 8, y: p.y - uy * 9 + ux * 8 }, { x: p.x - ux * 9 + uy * 8, y: p.y - uy * 9 - ux * 8 }], true) });
      g.style.opacity = String(Math.min(1, (long - 20) / 16));
    }
    const r = unit * RING;
    const points = Array.from({ length: 49 }, (_, i) => view.spot(x + sin((i / 48) * 2 * PI) * r, y, z + cos((i / 48) * 2 * PI) * r));
    show(this.ring.g, !active || active === 'turn');
    put(this.ring.path, { d: line(points, true) });
    put(this.ring.hit, { d: line(points, true) });
    // Its knob is where the hand is: in front, a little to the right. While it turns, it goes with the thing.
    const face = active === 'turn' && all.length === 1 ? (all[0].turn * PI) / 180 : ((view.eye.ahead + 180 + 38) * PI) / 180;
    const knob = view.spot(x + sin(face) * r, y, z + cos(face) * r);
    put(this.ring.knob, { cx: knob.x, cy: knob.y });
    const grows = all.some((h) => startOf(h.id) < 0);
    show(this.size.g, grows && (!active || active === 'size'));
    const [sx, sy] = [c.x - 50, c.y - 50];
    put(this.size.shaft, { d: line([{ x: c.x - 10, y: c.y - 10 }, { x: sx + 6, y: sy + 6 }]) });
    put(this.size.knob, { x: sx - 8.5, y: sy - 8.5 });
  }
  private brushes(ring: { at: V3; r: number } | null) {
    show(this.brush, !!ring);
    if (!ring) return;
    const { view, space } = now();
    const s = space.surface;
    const points = Array.from({ length: 64 }, (_, i) => {
      const [px, pz] = [ring.at[0] + sin((i / 64) * 2 * PI) * ring.r, ring.at[2] + cos((i / 64) * 2 * PI) * ring.r];
      return view.spot(px, s ? heightOf(s, px, pz) + 0.05 : ring.at[1], pz);
    });
    put(this.brush, { d: points.every((p) => p.front) ? line(points, true) : '' });
  }
  private ways(all: readonly Held[]) {
    const it = all.length === 1 && !this.hand.busy ? this.moving() : this.active === 'way' ? this.moving() : null;
    show(this.way.g, !!it);
    if (!it) return;
    const { view } = now();
    const w = spin(turned(it.t.turn ?? 0), { x: it.by[0], y: it.by[1], z: it.by[2] });
    const high = 0.15;
    const [a, b] = [view.spot(it.t.at[0], it.t.at[1] + high, it.t.at[2]), view.spot(it.t.at[0] + w.x, it.t.at[1] + w.y + high, it.t.at[2] + w.z)];
    show(this.way.g, a.front && b.front);
    put(this.way.path, { d: line([a, b]) });
    put(this.way.knob, { cx: b.x, cy: b.y });
  }
  /** Lines between things that know of each other: a button and its door, two ways through. */
  private names() {
    const { doc, view, shapes } = now();
    const lines: string[] = [];
    if (doc.chosen.size && doc.chosen.size < 24 && !work.get().playing) {
      const named = new Map(doc.things.filter((t) => t.name).map((t) => [t.name!, t]));
      for (const t of doc.things) {
        const { send, button, opens } = shapes.does(t);
        for (const to of [send?.to, button?.for, opens?.button]) {
          const other = to ? named.get(to) : undefined;
          if (!other || (!doc.chosen.has(t.id) && !doc.chosen.has(other.id))) continue;
          const [a, b] = [view.spot(t.at[0], t.at[1] + 0.8, t.at[2]), view.spot(other.at[0], other.at[1] + 0.8, other.at[2])];
          if (a.front && b.front) lines.push(`M${a.x.toFixed(1)} ${a.y.toFixed(1)}Q${((a.x + b.x) / 2).toFixed(1)} ${(Math.min(a.y, b.y) - 46).toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`);
        }
      }
    }
    while (this.links.childElementCount > lines.length) this.links.lastElementChild!.remove();
    while (this.links.childElementCount < lines.length) el('path', this.links);
    lines.forEach((d, i) => this.links.children[i].setAttribute('d', d));
  }

  // ---- how far a person jumps

  /** From what is chosen to the things around it that one could jump to, or from them to it: always from the lower one up. */
  private work(id: string) {
    const { doc, space, shapes } = now();
    const ids = `${id} ${doc.version}`;
    if (this.jumps.ids === ids) return;
    this.jumps = { ids, top: null, near: [] };
    const t = doc.thing(id);
    const does = t && shapes.does(t);
    if (!t || !does || does.take || does.send || does.sits || does.rides || t.still === false || /^(tree|bush|plant|flower|grass|houses?|lamp|post|sign)/.test(t.piece)) return;
    // While it is in the hand nothing stands on it, but it is still what is being asked about.
    space.hold(new Set());
    const top = topOf(space, t);
    const floor = space.height(t.at[0], t.at[2]) ?? -Infinity;
    if (!top || (top.middle[1] - floor < 0.5 && top.high <= PACE.jump)) return;
    this.jumps.top = top;
    const reach = (jumps(-3, top.high) ?? 5) + top.r;
    const near = doc.things
      .filter((o) => o.id !== id && !shapes.does(o).take && !/^(tree|bush|plant|flower|grass)/.test(o.piece))
      .map((o) => ({ o, far: hypot(o.at[0] - t.at[0], o.at[2] - t.at[2]) - Math.max(...(shapes.pieces[o.piece]?.size ?? [1])) / 2 }))
      .filter((o) => o.far < reach + 4 && Math.abs(o.o.at[1] - t.at[1]) < top.high + 5)
      .sort((a, b) => a.far - b.far)
      .slice(0, 9);
    for (const { o } of near) {
      const other = topOf(space, o);
      const ground = space.height(o.at[0], o.at[2]) ?? -Infinity;
      // What stands on the ground and is no higher than a jump is got to from there, and nobody asks.
      if (!other || (other.middle[1] - ground < PACE.jump && o.at[1] - ground < 0.35)) continue;
      const up = other.middle[1] >= top.middle[1];
      const it = up ? hop(space, t, o, top, other) : hop(space, o, t, other, top);
      // Two that touch are walked over, and what is far too high was never meant.
      if (!it || hypot(it.to[0] - it.from[0], it.to[2] - it.from[2]) < 0.4 || it.up > 2.5 || it.far > 3.5) continue;
      this.jumps.near.push({ it, good: isThere(it), high: up ? top.high : other.high });
      if (this.jumps.near.length === NEAR) break;
    }
  }
  private arches(all: readonly Held[]) {
    const id = all.length === 1 && startOf(all[0].id) < 0 && !work.get().runs ? all[0].id : null;
    if (id) this.work(id);
    const { top, near } = id ? this.jumps : { top: null, near: [] };
    const { view } = now();
    // Around where one stands, as far as a jump goes on the same height.
    show(this.rim, !!top);
    if (top) {
      const far = jumps(0, top.high)!;
      const points = top.edge.map((p) => {
        const [dx, dz] = [p[0] - top.middle[0], p[2] - top.middle[2]];
        const d = hypot(dx, dz) || 1;
        return view.spot(p[0] + (dx / d) * far, top.middle[1], p[2] + (dz / d) * far);
      });
      put(this.rim, { d: points.every((p) => p.front) ? line(points, true) : '' });
    }
    this.hops.forEach((h, i) => {
      const n = near[i];
      show(h.g, !!n);
      if (!n) return;
      const { it, good, high } = n;
      h.g.setAttribute('class', good ? 'hop good' : 'hop');
      const arc = arch(it, high).map((p) => view.spot(...p));
      const front = arc.every((p) => p.front);
      put(h.path, { d: front ? line(arc) : '' });
      const [end, to] = [arc.at(-1)!, view.spot(...it.to)];
      put(h.gap, { d: !good && front && to.front ? line([end, to]) : '' });
      show(h.text, !good && front);
      if (!good) {
        const missing = it.up > 0.05 ? wordsNow().missingUp(metres(Math.ceil(it.up * 10) / 10)) : wordsNow().missing(metres(Math.ceil(it.far * 10) / 10));
        if (h.text.textContent !== missing) h.text.textContent = missing;
        // Over the way there, and to the side that it comes from: over the thing itself there are the handles.
        const [first, top] = [arc[0], Math.min(...arc.map((p) => p.y), to.y)];
        h.text.style.textAnchor = first.x < to.x ? 'end' : 'start';
        put(h.text, { x: (first.x + to.x) / 2, y: top - 16 });
      }
    });
  }
}

/** The way of a jump through the air: up, over, and down to where it ends or to where it falls short. */
function arch({ from, to, far }: Hop, high: number): V3[] {
  const up = Math.min(to[1] - from[1], high);
  const lasts = flies(high, up)!;
  const rises = Math.sqrt((2 * high) / 20);
  const gap = hypot(to[0] - from[0], to[2] - from[2]) || 1;
  const goes = Math.max(0, gap - far);
  return Array.from({ length: 25 }, (_, i) => {
    const t = (i / 24) * lasts;
    const y = t < rises ? Math.sqrt(2 * 20 * high) * t - 10 * t * t : high - 15 * (t - rises) ** 2;
    const u = ((i / 24) * goes) / gap;
    return [from[0] + (to[0] - from[0]) * u, from[1] + y, from[2] + (to[2] - from[2]) * u];
  });
}
