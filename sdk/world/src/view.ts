import { AnimationMixer, Group, Matrix4, Object3D, PerspectiveCamera, Quaternion, Scene, Vector3, type WebGLRenderer } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { Eyes, type Subject } from './camera.ts';
import { feetOf } from './feet.ts';
import type { Sky } from './format.ts';
import type { Game } from './game.ts';
import type { Item } from './item.ts';
import type { V3 } from './piece.ts';
import type { Air, Body, Detail, Effects, Ground, Light, Now, People, Placed, Puff, Theme, Things } from './seen.ts';
import * as made from './seen/index.ts';
import type { Somebody } from './somebody.ts';

import type { Spot } from './words.ts';

/** The picture: what the part that decides knows, drawn with the light, the bodies and the pieces of `seen/`. */
const [M, Q, P, S, V] = [new Matrix4(), new Quaternion(), new Vector3(), new Vector3(), new Vector3()];
const ABOUT = new Vector3();
const MOST = 24;
/** So many metres of the sea are heard around it. */
const SHORE = 14;

type Shown = { body: Body; now: Now; at: Vector3; eyes: Vector3; slope: Vector3; shadow: number };
type Model = { node: Object3D; mixer: AnimationMixer | null };

export const luckOf = (id: string) => ([...id].reduce((n, l) => (Math.imul(n, 33) ^ l.charCodeAt(0)) >>> 0, 5381) % 997) / 997;

/** The light, the ground and the air of the same world, already made by somebody who goes on with them afterwards: the editor, where one plays for a moment. */
export type Lent = { light: Light; ground: Ground | null; air: Air };

export class View {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(60, 1, 0.12, 1400);
  readonly eyes: Eyes;
  private light!: Light;
  private things!: Things;
  private people!: People;
  private ground: Ground | null = null;
  private air!: Air;
  private effects!: Effects;
  private readonly items = new Map<Item, Placed>();
  private readonly models = new Map<Item, Model>();
  private readonly crowd = new Map<Somebody, Shown>();
  private readonly whose = new Map<Body, Somebody>();
  private readonly trails = new Map<Item, () => void>();
  private detail_: Detail = 3;
  private lite_ = false;
  private wide = 1;
  private high = 1;
  private t = 0;
  private near = 0;
  stepped: (who: Somebody, at: V3, hard: number) => void = () => {};
  thunder: (far: number) => void = () => {};

  constructor(
    readonly gl: WebGLRenderer,
    private readonly game: Game,
    private theme: Theme,
    private readonly calm: boolean,
    private lent: Lent | null = null,
  ) {
    this.eyes = new Eyes(game.physics, (at) => game.where(at), calm);
    this.make();
  }

  /** All that is seen, in the light of now. For another theme or another hour it is made again. */
  private make() {
    const { game, scene, gl, theme, calm, lent } = this;
    const { land } = game.file;
    const sky = game.sky_;
    this.light = lent?.light ?? made.makeLight(gl, sky.look, theme, sky, calm);
    this.things = made.makeThings(this.light);
    this.people = made.makePeople(this.light, MOST, game.how.cast);
    this.ground = lent ? lent.ground : land ? made.makeGround(land, this.light) : null;
    this.air = lent?.air ?? made.makeAir(sky, this.light, land?.beyond ?? 'nothing', land?.water ?? null);
    this.effects = made.makeEffects(this.light);
    for (const it of [this.light, this.things, this.people, this.ground, this.air, this.effects]) if (it) scene.add(it.node);
    this.people.step = (body, at, hard) => {
      const who = this.whose.get(body);
      if (who) this.stepped(who, [at.x, at.y, at.z], hard);
    };
    this.air.thunder = (far) => this.thunder(far);
    for (const item of game.items) if (!item.gone) this.add(item);
    for (const who of game.everybody) this.join(who);
    this.detail(this.detail_, this.lite_);
  }
  private unmake() {
    for (const it of this.items.values()) it.drop();
    this.items.clear();
    for (const [item] of this.models) this.unmodel(item);
    this.crowd.clear();
    this.whose.clear();
    for (const stop of this.trails.values()) stop();
    this.trails.clear();
    const { lent } = this;
    for (const it of [this.effects, this.air, this.ground, this.people, this.things, this.light]) {
      if (it && it !== lent?.light && it !== lent?.ground && it !== lent?.air) it.drop();
      it?.node.removeFromParent();
    }
    this.lent = null;
  }
  /** The person has another theme, or it is another hour of the day. */
  again(theme: Theme = this.theme) {
    this.theme = theme;
    this.unmake();
    this.make();
  }
  sky(_sky: Sky) {
    this.again();
  }
  /** The ground was shaped where it is. */
  shaped() {
    this.ground?.change();
    this.light.moved();
  }
  color(name: string): V3 {
    return this.light.color(name);
  }

  // ---- things

  private matrix(item: Item, much = 1): Matrix4 {
    const { was, is } = item;
    const k = much < 1 && item.kind !== 'still' && item.kind !== 'ghost' ? much : 1;
    P.set(was.x + (is.x - was.x) * k, was.y + (is.y - was.y) * k - item.drops, was.z + (is.z - was.z) * k);
    if (k < 1 && was.q !== is.q) {
      const s = was.q.x * is.q.x + was.q.y * is.q.y + was.q.z * is.q.z + was.q.w * is.q.w < 0 ? -1 : 1;
      Q.set(was.q.x + (s * is.q.x - was.q.x) * k, was.q.y + (s * is.q.y - was.q.y) * k, was.q.z + (s * is.q.z - was.q.z) * k, was.q.w + (s * is.q.w - was.q.w) * k).normalize();
    } else Q.set(is.q.x, is.q.y, is.q.z, is.q.w);
    if (item.shakes > 0) {
      const a = item.shakes * 0.05;
      const n = luckOf(item.id) * 9;
      P.x += Math.sin(this.t * 61 + n) * a;
      P.z += Math.cos(this.t * 53 + n) * a;
      Q.multiply(ROLL.setFromAxisAngle(Z, Math.sin(this.t * 47 + n) * a * 0.6));
    }
    // What comes back grows into its place.
    const grows = item.fades < 1 && item.solid && !item.what.blink ? 0.35 + 0.65 * item.fades : 1;
    return M.compose(P, Q, S.set(item.size[0] * grows, item.size[1] * grows, item.size[2] * grows));
  }
  add(item: Item) {
    const { model } = item;
    if (model.model) return this.bring(item);
    const moves = item.kind === 'moved' || item.kind === 'loose';
    const it = this.things.add(model, { at: this.matrix(item), with: item.file.with, color: item.changed.c ?? item.file.color, seed: luckOf(item.id), moves });
    this.items.set(item, it);
    if (item.fades < 1 || item.hidden) it.fade(item.hidden ? 0 : item.fades);
    if (!moves && this.ground && !this.lent) this.stands(item);
  }
  /** Air that pushes is seen: it takes streaks and leaves along. */
  private blow(dt: number) {
    if ((this.blew += dt) < 0.1) return;
    this.blew = 0;
    for (const item of this.items.keys()) {
      const { push } = item.what;
      if (!push || item.hidden || item.fades < 0.6 || P.set(item.is.x, item.is.y, item.is.z).distanceTo(this.camera.position) > 34) continue;
      const way = new Vector3(...push.by).applyQuaternion(Q.set(item.is.q.x, item.is.q.y, item.is.q.z, item.is.q.w));
      const [wide, high, deep] = item.model.size.map((v, k) => v * item.size[k]);
      const at = new Vector3((Math.random() - 0.5) * wide, Math.random() * high, (Math.random() - 0.5) * deep).add(P).addScaledVector(way, -0.18);
      this.effects.puff('wind', at, { way: way.multiplyScalar(1.4), much: 1 });
    }
  }
  private blew = 0;
  /** Grass does not grow through a wall, and the ground is darker around the foot of things. */
  private stands(item: Item) {
    if (!this.game.land || Math.abs(item.is.y - this.game.height(item.is.x, item.is.z)) > 0.8) return;
    for (const { at, r } of feetOf(item.made, this.matrix(item))) this.ground!.under(at, r);
  }
  /** A model of the game: drawn as it was made, in the light of this world. */
  private bring(item: Item) {
    const { scene, plays } = item.model.model!;
    const node = new Group();
    node.add(clone(scene));
    this.light.dress(node);
    node.matrixAutoUpdate = false;
    node.matrix.copy(this.matrix(item));
    this.scene.add(node);
    const mixer = plays ? new AnimationMixer(node.children[0]) : null;
    if (mixer && plays) mixer.clipAction(plays).play();
    this.models.set(item, { node, mixer });
  }
  private unmodel(item: Item) {
    const it = this.models.get(item);
    it?.mixer?.stopAllAction();
    it?.node.removeFromParent();
    this.models.delete(item);
  }
  dress(item: Item) {
    const name = item.changed.c ?? item.file.color ?? item.model.color;
    if (name) this.items.get(item)?.color(name);
  }
  remove(item: Item) {
    this.items.get(item)?.drop();
    this.items.delete(item);
    this.unmodel(item);
    this.trails.get(item)?.();
    this.trails.delete(item);
  }

  // ---- people

  join(who: Somebody) {
    if (this.crowd.has(who) || this.crowd.size >= MOST) return;
    const body = this.people.join(who.dressed);
    const at = new Vector3();
    this.crowd.set(who, { body, at, eyes: new Vector3(), slope: new Vector3(0, 1, 0), shadow: 0, now: { at, turn: 0, doing: 'stand', speed: 0, rise: 0 } });
    this.whose.set(body, who);
  }
  change(who: Somebody) {
    this.crowd.get(who)?.body.dress(who.dressed);
  }
  leave(who: Somebody) {
    const it = this.crowd.get(who);
    if (!it) return;
    this.people.leave(it.body);
    this.crowd.delete(who);
    this.whose.delete(it.body);
  }
  body(who: Somebody): Body | undefined {
    return this.crowd.get(who)?.body;
  }

  puff(kind: Puff, at: V3, how: { color?: string; much?: number; way?: V3 } = {}) {
    this.effects.puff(kind, V.set(...at), { color: how.color, much: how.much, way: how.way ? new Vector3(...how.way) : undefined });
  }
  wet(at: V3, much: number) {
    this.ground?.wet(V.set(...at), much);
  }

  // ---- each picture

  /** `lite`: every point is painted the short way. With the least detail it always is. */
  detail(is: Detail, lite = false) {
    this.detail_ = is;
    this.lite_ = lite;
    this.light.short(lite || is === 0);
    for (const it of [this.light, this.things, this.people, this.ground, this.air]) it?.detail(is);
    for (const it of [this.people, this.ground, this.air, this.effects]) if (it) this.light.shorten(it.node);
  }
  size(wide: number, high: number, sharp: number) {
    [this.wide, this.high] = [wide, high];
    this.gl.setPixelRatio(sharp);
    this.gl.setSize(wide, high, false);
    this.camera.aspect = wide / Math.max(1, high);
    this.camera.updateProjectionMatrix();
  }

  private show(who: Somebody, it: Shown, first: boolean) {
    const { seen } = who;
    const { now } = it;
    it.at.set(seen.x, seen.y, seen.z);
    now.turn = seen.turn;
    now.doing = seen.doing;
    now.speed = Math.hypot(seen.vx, seen.vz);
    now.rise = seen.vy;
    now.size = who.size;
    now.holds = who.kept.i ? 'front' : null;
    // Whoever is out of the round is seen through; whoever fell off the network fades.
    now.gone = Math.max(seen.gone, seen.doing === 'out' ? 0.6 : 0, first ? 1 : 0);
    const ground = who.walker?.ground;
    now.slope = ground ? it.slope.set(ground.nx, ground.ny, ground.nz) : undefined;
    now.floor = who.walker ? (ground ? seen.y : this.game.floorUnder(seen, who.walker.body)) : seen.y - seen.floor;
    now.eyes = who.eyes ? it.eyes.set(who.eyes[0], who.eyes[1] + 1.3, who.eyes[2]) : this.glance(who, it);
    it.body.show(now);
  }
  /** People look at each other when they are near. */
  private glance(who: Somebody, it: Shown): Vector3 | null {
    if (it.now.speed > 3.5) return null;
    let best: Shown | null = null;
    let least = 4.5;
    for (const [other, its] of this.crowd) {
      if (other === who || other.isOut) continue;
      const far = its.at.distanceTo(it.at);
      const a = Math.atan2(its.at.x - it.at.x, its.at.z - it.at.z) - (it.now.turn * Math.PI) / 180;
      if (far < least && Math.cos(a) > 0.1) [least, best] = [far, its];
    }
    return best ? it.eyes.copy(best.body.top).setY(best.body.top.y - 0.35) : null;
  }

  /** Draws the world as it is between two steps. */
  draw(much: number, dt: number, subject: Somebody) {
    const { game, camera, eyes } = this;
    this.t += dt;
    const { t } = this;
    const first = eyes.mode === 'first';
    const w = subject.walker;
    const { seen } = subject;
    const ride = game.byId(subject.kept.r?.[0]);
    const s: Subject = { x: seen.x, y: seen.y, z: seen.z, vx: seen.vx, vy: seen.vy, vz: seen.vz, turn: seen.turn, size: subject.size, stands: w ? !!w.ground || seen.doing === 'climb' || seen.doing === 'swim' || w.held : seen.floor < 0.1, rides: ride ? Math.max(ride.model.size[0], ride.model.size[2]) * 0.7 : undefined };
    eyes.update(dt, s, this.wide / Math.max(1, this.high));
    camera.position.set(eyes.at.x, eyes.at.y, eyes.at.z);
    const water = game.sea;
    this.eyes.water = water;
    if (water !== null && Math.abs(water - this.flood) > 0.002) this.ground?.flood((this.flood = water));
    if (typeof water === 'number' && camera.position.y < water + 0.25) camera.position.y = water + 0.25;
    camera.lookAt(eyes.to.x, eyes.to.y, eyes.to.z);
    if (Math.abs(camera.fov - eyes.fov) > 0.01) {
      camera.fov = eyes.fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();

    // Where there is no room the eye comes right up to them, and a hat would be all that one sees.
    const near = first || camera.position.distanceTo(P.set(s.x, s.y + 1.25 * s.size, s.z)) < 0.95 * s.size;
    for (const [who, it] of this.crowd) this.show(who, it, near && who === subject);
    this.people.update(t, dt, camera);

    for (const item of game.living) {
      const it = this.items.get(item);
      const model = this.models.get(item);
      if (!it && !model) continue;
      let to: Matrix4;
      const holder = item.held ? game.person(item.held) : undefined;
      const hands = holder && this.crowd.get(holder)?.body.hands;
      if (hands && !item.what.rides) {
        const high = item.model.size[1] * item.size[1];
        P.set(hands.x, hands.y - high * 0.42, hands.z);
        to = M.compose(P, Q.setFromAxisAngle(Y, (holder.seen.turn * Math.PI) / 180), S.set(...item.size));
      } else to = this.matrix(item, much);
      const seen_ = item.held && hands ? 1 : item.hidden ? 0 : item.fades;
      if (it) {
        it.move(to);
        it.fade(seen_);
        it.bright(1 + item.shakes * 0.35);
      } else if (model) {
        model.node.matrix.copy(to);
        model.node.visible = seen_ > 0.05;
      }
    }
    for (const m of this.models.values()) m.mixer?.update(dt);

    const around = V.set(seen.x, seen.y, seen.z);
    // From a place that a game chose, or out of the eyes of the person, nothing has to give way.
    const about = eyes.mode === 'still' || eyes.mode === 'path' || first ? null : ABOUT.set(s.x, s.y + 0.95 * s.size, s.z);
    this.light.update(t, around, camera, about);
    this.ground?.update(t, dt, around, [...this.crowd.values()].map((c) => c.at), camera);
    this.things.update(t, camera);
    this.air.update(t, dt, camera);
    this.blow(dt);
    this.effects.wet(eyes.glass);
    this.effects.update(t, dt, camera);
    this.gl.render(this.scene, camera);
  }

  /** Where a place of the world is on the screen. */
  spot(at: V3): Spot {
    P.set(...at);
    const far = P.distanceTo(this.camera.position);
    P.project(this.camera);
    return { x: (P.x * 0.5 + 0.5) * this.wide, y: (-P.y * 0.5 + 0.5) * this.high, far, front: P.z < 1 && P.z > -1 };
  }
  /** The way from the eye through a point of the screen. */
  way(x: number, y: number): { from: V3; to: V3 } {
    P.set((x / this.wide) * 2 - 1, -(y / this.high) * 2 + 1, 0.5).unproject(this.camera).sub(this.camera.position).normalize();
    return { from: this.camera.position.toArray() as V3, to: [P.x, P.y, P.z] };
  }
  /** How near the sea is, 0 to 1. */
  shore(at: V3): number {
    const { land } = this.game.file;
    const water = this.game.sea;
    if (!land || water === null) return 0;
    // Looked at now and then: the sea does not move.
    if (++this.near % 20 === 1) {
      let least = SHORE;
      for (let k = 0; k < 12; k++)
        for (const r of [3, 7, 12]) if (this.game.height(at[0] + Math.sin(k) * r, at[2] + Math.cos(k) * r) < water) least = Math.min(least, r);
      this.coast = Math.max(0, 1 - least / SHORE) * Math.max(0, 1 - (at[1] - water) / 22);
    }
    return this.coast;
  }
  private coast = 0;
  /** How high the ground was last told that the water is. */
  private flood = NaN;

  close() {
    this.unmake();
  }
}
const ROLL = new Quaternion();
const [Y, Z] = [new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
