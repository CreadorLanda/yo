import { Color, Group, Matrix4, Quaternion, Raycaster, Scene as Scene3, SRGBColorSpace, Vector3, WebGLRenderer } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { blinks, goes, placed } from '../../../world/src/does.ts';
import { feetOf } from '../../../world/src/feet.ts';
import type { Does, Sky, SkyLook, Thing } from '../../../world/src/format.ts';
import { lookFor } from '../../../world/src/look.ts';
import type { Piece, V3 } from '../../../world/src/piece.ts';
import { Quality } from '../../../world/src/quality.ts';
import type { Body, Now, Placed, Theme } from '../../../world/src/seen.ts';
import { makeAir, makeEffects, makeGround, makeLight, makePeople, makeThings } from '../../../world/src/seen/index.ts';
import { Outline, type Line } from '../../../world/src/seen/outline.ts';
import type { WorldLight } from '../../../world/src/seen/light.ts';
import type { WorldThings } from '../../../world/src/seen/things.ts';
import { luckOf, type Lent } from '../../../world/src/view.ts';
import { same } from '../../src/world/change.ts';
import { START, type Doc, type News } from '../../src/world/doc.ts';
import { poseOf, sizeOf, type Shapes } from '../../src/world/space.ts';
import { Eye } from './eye.ts';

/**
 * The world as it is seen while it is made. It is drawn by the kit itself, with nothing between: what is seen here is what
 * a phone shows.
 */
const [P, Q, S, V, W] = [new Vector3(), new Quaternion(), new Vector3(), new Vector3(), new Vector3()];

/** What was moved goes back among what stands still a moment after the hand let go: its shadow is made once, and not in each picture. */
const SETTLES = 260;
/** Something that was just put down gives a little under its own weight. */
const LANDS = 380;
const PEOPLE = 18;

type Foot = { at: Vector3; r: number };
type Shown = {
  t: Thing;
  does: Does;
  it: Placed | null;
  /** A model of the creator, which is drawn as it was made. */
  guest: Group | null;
  moves: boolean;
  feet: Foot[];
  landed: number;
};

export class World3 {
  readonly gl: WebGLRenderer;
  readonly eye: Eye;
  readonly scene = new Scene3();
  private light!: WorldLight;
  private things!: WorldThings;
  private ground: ReturnType<typeof makeGround> | null = null;
  private air!: ReturnType<typeof makeAir>;
  private people!: ReturnType<typeof makePeople>;
  effects!: ReturnType<typeof makeEffects>;
  private outline!: Outline;
  private readonly shown = new Map<string, Shown>();
  private readonly whose = new WeakMap<Placed, string>();
  private bodies: { body: Body; now: Now }[] = [];
  /** Those that go somewhere by themselves. */
  private readonly living = new Set<string>();
  private readonly moved = new Set<string>();
  private settles = 0;
  /** What is being held over the world and is not in it yet. */
  private carried: { it: Placed; piece: string } | null = null;
  /** Things that are shown fainter: the end of a way, one that is being replaced. */
  private readonly quality: Quality;
  private pictures = 0;
  private wide = 1;
  private high = 1;
  private t = 0;
  /** The clock of what moves by itself, and whether it runs. */
  clock = 0;
  runs = false;
  /** Somebody else draws now: the game that is being played. */
  lentOut = false;
  chosen: Line = { color: new Color(), much: 1, of: new Set() };
  over: Line = { color: new Color(), much: 0.55, of: new Set() };
  private readonly end: () => void;

  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly doc: Doc,
    readonly shapes: Shapes,
    private theme: Theme,
    private readonly calm: () => boolean,
  ) {
    this.gl = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
    this.quality = new Quality(Math.min(devicePixelRatio || 1, 2), 3);
    this.eye = new Eye(calm);
    this.make();
    this.end = doc.hear((news) => this.hear(news));
  }

  // ---- making it, and making it again

  private make() {
    const { doc, gl, theme } = this;
    const { land, sky } = doc;
    this.light = makeLight(gl, sky.look, theme, sky, this.calm()) as WorldLight;
    this.things = makeThings(this.light) as WorldThings;
    this.ground = land && makeGround(land, this.light);
    this.air = makeAir(sky, this.light, land?.beyond ?? 'nothing', land?.water ?? null);
    this.people = makePeople(this.light, PEOPLE);
    this.effects = makeEffects(this.light);
    this.outline = new Outline(this.things, this.light);
    this.attach();
    for (const t of doc.things) this.add(t);
    this.gather();
    this.detail();
  }
  private attach() {
    for (const it of [this.light, this.things, this.people, this.ground, this.air, this.effects]) if (it) this.scene.add(it.node);
  }
  private unmake() {
    for (const it of this.shown.values()) it.guest?.removeFromParent();
    this.shown.clear();
    this.living.clear();
    this.moved.clear();
    this.bodies = [];
    this.carried = null;
    this.outline.drop();
    for (const it of [this.effects, this.people, this.air, this.ground, this.things, this.light]) {
      it?.drop();
      it?.node.removeFromParent();
    }
    this.chosen.of.clear();
    this.over.of.clear();
  }
  /** In another light. What was in use is let go only when the new one is there, so that nothing is worked out twice. */
  again(theme: Theme = this.theme) {
    this.theme = theme;
    const ids = { chosen: this.idsOf(this.chosen.of), over: this.idsOf(this.over.of) };
    this.unmake();
    this.make();
    this.line('chosen', ids.chosen);
    this.line('over', ids.over);
  }
  private detail() {
    for (const it of [this.light, this.things, this.ground, this.air, this.people]) it?.detail(this.quality.detail);
  }
  /** The light, the ground and the air of this world, for somebody who plays in it for a moment. */
  lend(): Lent {
    this.lentOut = true;
    this.clear(0);
    return { light: this.light, ground: this.ground, air: this.air };
  }
  back() {
    this.lentOut = false;
    this.attach();
    this.detail();
    this.gl.autoClear = true;
  }

  // ---- things

  private matrix(t: Thing, at = poseOf(t), grows = 1): Matrix4 {
    const [x, y, z] = sizeOf(t);
    P.set(at.x, at.y, at.z);
    Q.set(at.q.x, at.q.y, at.q.z, at.q.w);
    // What it loses in height it gains around.
    const wide = 1 + (1 - grows) * 0.45;
    return new Matrix4().compose(P, Q, S.set(x * wide, y * grows, z * wide));
  }
  private add(t: Thing, moves = false): Shown {
    const piece = this.shapes.pieces[t.piece];
    const does = this.shapes.does(t);
    const lives = goes(does) || !!does.blink;
    const it: Shown = { t, does, it: null, guest: null, moves: moves || lives, feet: [], landed: -1 };
    this.shown.set(t.id, it);
    if (lives) this.living.add(t.id);
    if (piece?.model) {
      it.guest = this.guest(piece);
      it.guest.matrix.copy(this.matrix(t));
      this.scene.add(it.guest);
    } else {
      // A piece that this kit does not know is still something, or its place in the file would be a mystery.
      it.it = this.things.add(piece ?? this.shapes.pieces.gift, { at: this.matrix(t), with: piece && t.with, color: piece ? t.color : 'stone', seed: luckOf(t.id), moves: it.moves });
      if (!piece) it.it.fade(0.45);
      else if (t.guide) it.it.fade(0.38);
      else if (t.ghost) it.it.fade(0.62);
      this.whose.set(it.it, t.id);
    }
    if (!it.moves) this.step(it);
    return it;
  }
  private guest(piece: Piece): Group {
    const node = new Group();
    node.add(clone(piece.model!.scene));
    this.light.dress(node);
    node.matrixAutoUpdate = false;
    return node;
  }
  private lose(id: string) {
    const it = this.shown.get(id);
    if (!it) return;
    if (it.it) {
      this.chosen.of.delete(it.it);
      this.over.of.delete(it.it);
      it.it.drop();
    }
    it.guest?.removeFromParent();
    this.shown.delete(id);
    this.living.delete(id);
    this.moved.delete(id);
    if (it.feet.length) this.bare(it.feet);
  }

  private hear(news: News) {
    if (news.land) {
      // The ground is another one. Everything else stays, but where it stood has to be pressed into it again.
      const { land, sky } = this.doc;
      const [ground, air] = [this.ground, this.air];
      this.ground = land && makeGround(land, this.light);
      this.air = makeAir(sky, this.light, land?.beyond ?? 'nothing', land?.water ?? null);
      ground?.drop();
      air.drop();
      if (!this.lentOut) this.attach();
      this.detail();
      for (const it of this.shown.values()) if (!it.moves) this.step(it);
      this.light.moved();
    } else if (news.ground) {
      this.ground?.change(news.ground);
      this.light.moved();
    }
    for (const id of news.things) this.changed(id);
    if (news.rest) {
      if (!same(this.sky, this.doc.sky)) this.airIs();
      this.gather();
    }
    if (news.things.size) this.settles = performance.now() + SETTLES;
  }
  private changed(id: string) {
    const t = this.doc.thing(id);
    const was = this.shown.get(id);
    if (!t) return this.lose(id);
    if (!was) return void this.add(t);
    // Only somewhere else: it is moved, and later it stands still again.
    if (was.t.piece === t.piece && was.t.color === t.color && was.t.ghost === t.ghost && was.t.guide === t.guide && same(was.t.with, t.with) && same(was.t.does, t.does)) {
      was.t = t;
      const at = this.matrix(t);
      if (was.guest) was.guest.matrix.copy(at);
      was.it?.move(at);
      if (!was.moves) this.moved.add(id);
      return;
    }
    const lines = { chosen: !!was.it && this.chosen.of.has(was.it), over: !!was.it && this.over.of.has(was.it) };
    this.lose(id);
    const { it } = this.add(t);
    if (it && lines.chosen) this.chosen.of.add(it);
    if (it && lines.over) this.over.of.add(it);
  }
  /** What was moved stands still from now on. */
  private settle() {
    const all = [...this.moved];
    this.moved.clear();
    const lines = { chosen: this.idsOf(this.chosen.of), over: this.idsOf(this.over.of) };
    const left: Foot[] = [];
    for (const id of all) {
      const it = this.shown.get(id);
      if (!it) continue;
      left.push(...it.feet);
      it.it?.drop();
      it.guest?.removeFromParent();
      it.feet = [];
      this.living.delete(id);
      this.shown.delete(id);
      const next = this.add(it.t);
      next.landed = it.landed;
    }
    this.line('chosen', lines.chosen);
    this.line('over', lines.over);
    if (left.length) this.bare(left);
  }

  // ---- where things stand on the ground

  private step(it: Shown) {
    const made = this.shapes.of(it.t);
    const land = this.doc.land;
    if (!this.ground || !land || !made) return;
    it.feet = feetOf(made, this.matrix(it.t));
    for (const f of it.feet) this.ground.under(f.at, f.r);
  }
  /** Nothing stands there any more, but for what stands beside it. */
  private bare(feet: readonly Foot[]) {
    const { ground } = this;
    if (!ground) return;
    const wide = (f: Foot) => f.r * 1.25 + 0.9;
    for (const f of feet) ground.bare(f.at, wide(f));
    for (const it of this.shown.values())
      for (const f of it.feet) if (feet.some((o) => Math.hypot(o.at.x - f.at.x, o.at.z - f.at.z) < wide(o) + wide(f))) ground.under(f.at, f.r);
  }
  flood(water: number) {
    this.ground?.flood(water);
  }

  // ---- the air, and where people begin

  private sky: Sky | null = null;
  private airIs() {
    this.sky = this.doc.sky;
    this.again();
  }
  private gather() {
    this.sky = this.doc.sky;
    const { starts } = this.doc;
    while (this.bodies.length > starts.length) this.people.leave(this.bodies.pop()!.body);
    starts.forEach((s, i) => {
      this.bodies[i] ??= { body: this.people.join(lookFor(`start ${i}`)), now: { at: new Vector3(), turn: 0, doing: 'stand', speed: 0, rise: 0 } };
      const { now } = this.bodies[i];
      now.at.set(...s.at);
      now.turn = s.turn;
    });
  }

  // ---- what is chosen

  private idsOf(all: Set<Placed>): string[] {
    return [...all].flatMap((it) => this.whose.get(it) ?? []);
  }
  line(which: 'chosen' | 'over', ids: Iterable<string>) {
    const of = new Set<Placed>();
    for (const id of ids) {
      const it = this.shown.get(id)?.it;
      if (it) of.add(it);
    }
    this[which].of = of;
  }
  /** A colour as it is in this light, for the screen. */
  colour(name: string): [number, number, number] {
    return this.light.color(name).map((v) => Math.round(255 * (v < 0.0031308 ? v * 12.92 : 1.055 * Math.min(1, v) ** (1 / 2.4) - 0.055))) as [number, number, number];
  }
  private dyed: string[] = [];
  /** Shows some things in another colour, and those that were shown so in their own again. */
  dye(ids: readonly string[], color: string | null) {
    for (const id of this.dyed) {
      const it = this.shown.get(id);
      const own = it && (it.t.color ?? this.shapes.pieces[it.t.piece]?.color);
      if (own) it.it?.color(own);
    }
    this.dyed = color ? [...ids] : [];
    if (color) for (const id of ids) this.shown.get(id)?.it?.color(color);
  }

  /** The middle and the size of what is chosen, for the camera to go and see it. */
  round(ids: Iterable<string>): { middle: Vector3; r: number } | null {
    const all = [...ids].flatMap((id): { middle: Vector3; r: number }[] => {
      if (id.startsWith(START)) {
        const s = this.doc.starts[Number(id.slice(1))];
        return s ? [{ middle: new Vector3(s.at[0], s.at[1] + 0.8, s.at[2]), r: 1.4 }] : [];
      }
      const it = this.shown.get(id);
      if (it?.it) return [this.things.round(it.it)].map((o) => ({ middle: o.middle.clone(), r: o.r }));
      return it ? [{ middle: new Vector3(...it.t.at), r: 2 }] : [];
    });
    if (!all.length) return null;
    const middle = all.reduce((sum, o) => sum.add(o.middle), new Vector3()).divideScalar(all.length);
    return { middle, r: Math.max(...all.map((o) => o.middle.distanceTo(middle) + o.r)) };
  }
  whole(): { middle: Vector3; r: number } {
    const { land } = this.doc;
    if (land) return { middle: new Vector3(0, 0, 0), r: land.side * 0.36 };
    return this.round(this.shown.keys()) ?? { middle: new Vector3(), r: 12 };
  }

  // ---- putting something down

  /** Shows a piece in the hand, before it is in the world. `null` when there is none. */
  carry(piece: string | null, t?: Omit<Thing, 'id' | 'piece'>) {
    if (this.carried && this.carried.piece !== piece) {
      this.carried.it.drop();
      this.carried = null;
    }
    const model = piece ? this.shapes.pieces[piece] : undefined;
    if (!piece || !model || !t || model.model) return;
    const at = this.matrix({ ...t, id: '', piece });
    if (!this.carried) {
      const it = this.things.add(model, { at, with: t.with, color: t.color, seed: 0.5, moves: true });
      it.fade(0.78);
      this.carried = { it, piece };
    }
    this.carried.it.move(at);
  }
  land(id: string) {
    const it = this.shown.get(id);
    if (!it || this.calm()) return;
    it.landed = performance.now();
    const at = this.round([id]);
    const y = it.t.at[1];
    if (at) this.effects.puff('dust', V.set(it.t.at[0], y + 0.05, it.t.at[2]), { much: Math.min(1.1, 0.25 + at.r * 0.16) });
  }

  // ---- pictures

  size(wide: number, high: number) {
    [this.wide, this.high] = [wide, high];
    this.gl.setPixelRatio(this.quality.sharp);
    this.gl.setSize(wide, high, false);
    this.eye.size(wide, high);
  }
  /** `ms`: since the last one. */
  draw(ms: number) {
    const dt = Math.min(0.1, ms / 1000);
    const now = performance.now();
    this.t += dt;
    if (this.runs) this.clock += dt;
    if (this.moved.size && now > this.settles && !this.held) this.settle();
    const { eye, t } = this;
    eye.update(dt);
    this.live(now);
    const { camera } = eye;
    const around = W.copy(eye.focus);
    this.clear(eye.far);
    this.light.update(t, around, camera);
    for (const b of this.bodies) b.body.show(b.now);
    this.people.update(t, dt, camera);
    this.ground?.update(t, dt, around, this.bodies.map((b) => b.now.at), camera);
    this.things.update(t, camera);
    this.air.update(t, dt, camera);
    this.effects.update(t, dt, camera);
    this.gl.autoClear = true;
    this.gl.render(this.scene, camera);
    this.outline.draw(this.gl, camera, [this.over, this.chosen], 1.9);
    // The first pictures make everything ready, and say nothing of how fast this computer is.
    if (++this.pictures > 40 && this.quality.frame(ms)) {
      this.detail();
      this.size(this.wide, this.high);
    }
  }
  /**
   * Whoever plays is never further from things than the haze begins. Whoever builds holds the whole world in their hands, and would
   * see it through all of that air: so it begins a little behind what is looked at, and from near it is where the phone has it.
   */
  private clear(far: number) {
    const [from, over] = this.light.is.haze;
    const haze = this.light.shared.uHaze.value as { x: number; y: number };
    const past = Math.max(0, far - 24);
    haze.x = from + past * 1.15;
    haze.y = over + past * 0.8;
  }
  /** Something is in somebody's hand now, and nothing settles until it is let go. */
  held = false;
  private live(now: number) {
    for (const id of this.living) {
      const it = this.shown.get(id);
      if (!it) continue;
      const at = this.runs ? placed(poseOf(it.t), it.does, this.clock) : poseOf(it.t);
      const m = this.matrix(it.t, at);
      if (it.guest) it.guest.matrix.copy(m);
      it.it?.move(m);
      if (it.does.blink) it.it?.fade(this.runs ? blinks(it.does.blink, this.clock).seen : 1);
    }
    for (const [id, it] of this.shown) {
      if (it.landed < 0) continue;
      const u = (now - it.landed) / LANDS;
      if (u >= 1) {
        it.landed = -1;
        if (!it.moves) this.moved.add(id);
      }
      const k = u >= 1 ? 1 : 1 - 0.2 * Math.exp(-u * 4.2) * Math.cos(u * 13);
      it.it?.move(this.matrix(it.t, undefined, k));
    }
  }
  /** Where a thing is now, also while it moves by itself. */
  where(id: string): V3 | null {
    const it = this.shown.get(id);
    if (!it) return null;
    if (!this.runs || !this.living.has(id)) return it.t.at;
    const p = placed(poseOf(it.t), it.does, this.clock);
    return [p.x, p.y, p.z];
  }

  // ---- from the screen into the world, and back

  spot(x: number, y: number, z: number): { x: number; y: number; front: boolean; far: number } {
    const { camera } = this.eye;
    const far = V.set(x, y, z).distanceTo(camera.position);
    V.project(camera);
    return { x: (V.x * 0.5 + 0.5) * this.wide, y: (-V.y * 0.5 + 0.5) * this.high, front: V.z > -1 && V.z < 1, far };
  }
  ray(x: number, y: number): { from: Vector3; way: Vector3 } {
    const { camera } = this.eye;
    const way = new Vector3((x / this.wide) * 2 - 1, -(y / this.high) * 2 + 1, 0.5).unproject(camera).sub(camera.position).normalize();
    return { from: camera.position.clone(), way };
  }
  /** What is under the pointer. A wire is as thin as a line, and nobody hits it: what is right beside the pointer counts too. */
  pick(x: number, y: number, near = 5): string | null {
    for (const [a, b] of near ? AROUND : ([[0, 0]] as const)) {
      const { from, way } = this.ray(x + a * near, y + b * near);
      const it = this.first(from, way);
      if (it) return it;
    }
    return null;
  }
  private first(from: Vector3, way: Vector3): string | null {
    const hit = this.things.pick(from, way, (it) => this.whose.has(it));
    let [best, far] = [hit ? this.whose.get(hit.it)! : null, hit?.far ?? Infinity];
    this.bodies.forEach(({ now }, i) => {
      // Somebody who stands there is as wide as a post.
      const d = toLine(from, way, now.at, 0.36, 1.65);
      if (d !== null && d < far) [best, far] = [START + i, d];
    });
    for (const [id, it] of this.shown) {
      if (!it.guest) continue;
      it.guest.updateMatrixWorld(true);
      const [h] = new Raycaster(from, way).intersectObject(it.guest, true);
      if (h && h.distance < far) [best, far] = [id, h.distance];
    }
    return best;
  }
  /** A picture of what is seen now, as it is on the screen. */
  shot(): string {
    this.draw(0);
    return this.canvas.toDataURL('image/jpeg', 0.86);
  }
  /** What this computer draws in each picture. */
  get cost() {
    const { calls, triangles } = this.gl.info.render;
    return { calls, triangles, sharp: this.quality.sharp, detail: this.quality.detail };
  }
  get accent(): Color {
    return this.chosen.color;
  }

  close() {
    this.end();
    this.unmake();
    this.gl.dispose();
  }
}
const AROUND = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]] as const;
/** How far along a line it meets an upright post. */
function toLine(from: Vector3, way: Vector3, foot: Vector3, r: number, high: number): number | null {
  const a = way.x * way.x + way.z * way.z;
  if (a < 1e-6) return null;
  const [dx, dz] = [from.x - foot.x, from.z - foot.z];
  const b = dx * way.x + dz * way.z;
  const d = b * b - a * (dx * dx + dz * dz - r * r);
  if (d < 0) return null;
  const t = (-b - Math.sqrt(d)) / a;
  const y = from.y + way.y * t;
  return t > 0 && y > foot.y && y < foot.y + high ? t : null;
}
export const colorOf = (css: string): Color => new Color().setStyle(css, SRGBColorSpace);
export type { SkyLook };
