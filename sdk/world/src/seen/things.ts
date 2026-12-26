import { BatchedMesh, Box3, BufferAttribute, BufferGeometry, Color, Frustum, Group, Matrix3, Matrix4, Sphere, Vector3, Vector4, type PerspectiveCamera } from 'three';
import type { Chosen, Made, Piece, Surface } from '../piece.ts';
import type { Detail, Lamp, Placed, Things } from '../seen.ts';
import { fewer } from './fewer.ts';
import { STILL, type WorldLight } from './light.ts';
import { own } from './surface.ts';

/** The three ways that something is drawn. Metal and lamps go with the walls: how they shine is in their points. */
type Way = 'body' | 'leaf' | 'glass' | 'falls';
const WAYS: readonly Way[] = ['body', 'leaf', 'glass', 'falls'];
const wayOf = (s: Surface): Way => (s === 'leaf' || s === 'glass' || s === 'falls' ? s : 'body');

/**
 * From how many times its own size away something is drawn with fewer triangles, by detail: first the shape that was made
 * for it, and then two that are made out of that one. And from where it is not drawn.
 */
export const NEAR = [
  [2.4, 6, 14],
  [2.6, 6.4, 16],
  [2.9, 7, 18],
  [3.2, 7.4, 19],
];
/** What is small has few triangles, and is whole from further away: a coin, a ball, a lamp. */
export const SMALL = 1.2;
export const LONGER = [1.8, 1.25, 1];
/** How large the cells are for the last two, for a thing whose size is 1: few enough that nobody sees a corner of what is round, there. */
const CELLS = [0.055, 0.16];
/**
 * How many triangles of things are in the picture at the most, by detail. In a world with more of them than that, coarser
 * shapes begin nearer, and what is small goes sooner: that is what gives way first, and far from the eye it is hardly seen.
 */
const FULL = [60e3, 100e3, 150e3, 230e3];
const CLOSEST = 0.4;
/** How many shapes go out at once, and in how many seconds. */
const PAST = { most: 28, lasts: 0.35 };
const GONE = [60, 90, 130, 170];

const [M, T, V, S, B, O] = [new Matrix4(), new Matrix4(), new Vector3(), new Sphere(), new Box3(), new Vector4()];

/** Every shape that is drawn in one way, in one call. It grows as it needs to. */
class Pool {
  readonly mesh: BatchedMesh;
  private readonly known = new Map<BufferGeometry, number>();
  private points = 0;
  private corners = 0;
  constructor(light: WorldLight, way: Way | 'ghost', still: boolean) {
    const m = (this.mesh = new BatchedMesh(64, 4096, 12288, light.surface(way)));
    const seenThrough = way === 'glass' || way === 'ghost' || way === 'falls';
    m.sortObjects = seenThrough;
    m.frustumCulled = false;
    if (!seenThrough) {
      m.castShadow = true;
      m.customDepthMaterial = light.shade(way);
    }
    m.layers.set(still ? STILL : 2);
    m.renderOrder = way === 'falls' ? 28 : way === 'glass' ? 30 : way === 'ghost' ? 29 : way === 'leaf' ? -1 : -2;
    m.visible = false;
  }
  shape(g: BufferGeometry): number {
    const had = this.known.get(g);
    if (had !== undefined) return had;
    const m = this.mesh;
    const [p, c] = [g.getAttribute('position').count, g.getIndex()!.count];
    this.points += p;
    this.corners += c;
    if (p > m.unusedVertexCount || c > m.unusedIndexCount) m.setGeometrySize(this.points * 2, this.corners * 2);
    const id = m.addGeometry(g);
    this.known.set(g, id);
    return id;
  }
  put(shape: number): number {
    const m = this.mesh;
    if (m.instanceCount >= m.maxInstanceCount) m.setInstanceCount(m.maxInstanceCount * 2);
    m.visible = true;
    return m.addInstance(shape);
  }
  take(id: number) {
    this.mesh.deleteInstance(id);
    if (!this.mesh.instanceCount) this.mesh.visible = false;
  }
  drop() {
    this.mesh.dispose();
    this.mesh.removeFromParent();
  }
}

/** A piece with one set of options, near and far. */
type Turns = NonNullable<Made['parts'][number]['turns']>;
type Form = { way: Way; shapes: (BufferGeometry | undefined)[]; turns: Turns | null };
type Model = { near: Made; forms: Form[]; middle: Vector3; r: number };
type Part = { form: Form; turns: Turns | null; pool: Pool; id: number };

class Thing implements Placed {
  readonly at = new Matrix4();
  readonly middle = new Vector3();
  r = 1;
  parts: Part[] = [];
  lamps: { it: Lamp; at: Vector3 }[] = [];
  readonly rgb = new Color(1, 1, 1);
  there = 1;
  light = 0;
  /** Which of its shapes is drawn: 0 is the finest. */
  level = 0;
  hidden = false;
  constructor(
    readonly home: WorldThings,
    readonly piece: string,
    readonly model: Model,
    readonly seed: number,
    public moves: boolean,
  ) {}
  get made() {
    return this.model.near;
  }
  /** Where it is, for what is near it and for whoever looks. */
  settle(to: Matrix4) {
    this.at.copy(to);
    this.middle.copy(this.model.middle).applyMatrix4(to);
    this.r = this.model.r * to.getMaxScaleOnAxis();
    for (const l of this.lamps) {
      V.copy(l.at).applyMatrix4(to);
      l.it.move([V.x, V.y, V.z]);
    }
  }
  move(to: Matrix4) {
    if (this.at.equals(to)) return;
    const still = !this.moves;
    this.settle(to);
    if (still) {
      this.moves = true;
      this.home.again(this);
    } else for (const p of this.parts) if (!p.turns) p.pool.mesh.setMatrixAt(p.id, to);
  }
  /** What turns by itself, at this moment. */
  turn(t: number) {
    for (const { turns, pool, id } of this.parts) {
      if (!turns) continue;
      const [x, y, z] = turns.at;
      const a = ((t / turns.in) % 1) * Math.PI * 2;
      (turns.around === 'x' ? M.makeRotationX(a) : turns.around === 'y' ? M.makeRotationY(a) : M.makeRotationZ(a)).setPosition(x, y, z);
      pool.mesh.setMatrixAt(id, M.premultiply(this.at).multiply(T.makeTranslation(-x, -y, -z)));
    }
  }
  color(name: string) {
    this.rgb.setRGB(...this.home.light.color(name));
    this.dye();
  }
  fade(much: number) {
    const k = Math.min(1, Math.max(0, much));
    if (Math.abs(k - this.there) < 0.004 && (k === 1) === (this.there === 1) && (k === 0) === (this.there === 0)) return;
    const [was, is] = [this.there, k];
    this.there = k;
    for (const l of this.lamps) l.it.dim(k);
    // What is seen through is drawn in another way, and what is gone is not drawn at all.
    if ((was < 1) !== (is < 1) || (was === 0) !== (is === 0)) this.home.again(this);
    else this.dye();
  }
  bright(much: number) {
    if (Math.abs(much - this.light) < 0.02) return;
    this.light = much;
    this.dye();
  }
  dye() {
    O.set(this.rgb.r, this.rgb.g, this.rgb.b, own(this.seed, this.there, this.light));
    for (const p of this.parts) p.pool.mesh.setColorAt(p.id, O);
  }
  drop() {
    this.home.lose(this);
  }
}

export class WorldThings implements Things {
  readonly node = new Group();
  private readonly pools = new Map<string, Pool>();
  private readonly models = new Map<string, Model>();
  private readonly all: Thing[] = [];
  /** Those with a part that turns by itself. */
  private readonly wheels = new Set<Thing>();
  private turn = 0;
  /** Shapes that something had a moment ago. Each goes away over the one that is there now, and nobody sees the change. */
  private readonly past: { it: Thing; part: Part; id: number; from: number }[] = [];
  private how: Detail = 3;
  /** 1, and less when there is too much in the picture. */
  private room = 1;
  private seen = 0;
  private readonly view = new Frustum();
  constructor(readonly light: WorldLight) {}

  private pool(way: Way | 'ghost', still: boolean): Pool {
    const key = `${way}${still ? '.' : ''}`;
    let it = this.pools.get(key);
    if (!it) {
      this.pools.set(key, (it = new Pool(this.light, way, still)));
      this.node.add(it.mesh);
    }
    return it;
  }

  /** What a piece looks like with these options. Made once. */
  model(piece: Piece, chosen: Chosen = {}): Model {
    const full: Record<string, number | string | boolean> = {};
    for (const [k, o] of Object.entries(piece.options ?? {})) full[k] = chosen[k] ?? o.start;
    const key = `${piece.id}|${JSON.stringify(full)}`;
    const had = this.models.get(key);
    if (had) return had;
    const near = piece.make(full, 1);
    const far = piece.make(full, 0);
    const forms: Form[] = [];
    B.makeEmpty();
    const key2 = (t?: Turns) => (t ? JSON.stringify(t) : '');
    for (const turns of new Set(near.parts.map((p) => key2(p.turns)))) for (const way of WAYS) {
      const of = (m: Made) => m.parts.filter((p) => wayOf(p.surface) === way && key2(p.turns) === turns).map((p) => whole(p.shape, p.surface));
      const [a, b] = [of(near), of(far)];
      if (!a.length) continue;
      const one = join(a);
      one.computeBoundingBox();
      B.union(one.boundingBox!);
      forms.push({ way, shapes: [one, b.length ? join(b) : one], turns: turns ? (JSON.parse(turns) as Turns) : null });
    }
    B.getBoundingSphere(S);
    const it: Model = { near, forms, middle: S.center.clone(), r: S.radius };
    this.models.set(key, it);
    return it;
  }

  /** One of the shapes of a form. The last two are made when they are first wanted. */
  shape(form: Form, model: Model, level: number): BufferGeometry {
    const had = form.shapes[level];
    if (had) return had;
    const far = form.shapes[1]!;
    if (form.way === 'falls') return far;
    // What has few already stays as it is. And what is small, a star or a key, is all outline: it keeps more of it.
    const light = far.getIndex()!.count < 240 * 3;
    return (form.shapes[level] = light && level === 2 ? far : fewer(far, model.r * CELLS[level - 2] * (model.r < 1.2 ? (level === 2 ? 0.55 : 0.78) : 1)));
  }

  add(piece: Piece, how: Parameters<Things['add']>[1]): Placed {
    const model = this.model(piece, how.with);
    const it = new Thing(this, piece.id, model, how.seed ?? 0.5, how.moves ?? false);
    const name = how.color ?? piece.color;
    if (name) it.rgb.setRGB(...this.light.color(name));
    for (const l of model.near.lamps ?? []) it.lamps.push({ it: this.light.lamp([0, 0, 0], l.color, l.reach), at: new Vector3(...l.at) });
    it.settle(how.at);
    this.place(it);
    this.all.push(it);
    return it;
  }

  private place(it: Thing) {
    if (it.there <= 0) return;
    const ghost = it.there < 1;
    for (const form of it.model.forms) {
      const { way, turns } = form;
      const pool = this.pool(ghost && way !== 'glass' && way !== 'falls' ? 'ghost' : way, !it.moves && !turns);
      const g = this.shape(form, it.model, it.level);
      const id = pool.put(pool.shape(ghost ? asLeaf(g) : g));
      pool.mesh.setMatrixAt(id, it.at);
      if (it.hidden) pool.mesh.setVisibleAt(id, false);
      it.parts.push({ form, turns, pool, id });
      if (turns) this.wheels.add(it);
    }
    it.dye();
    if (!it.moves) this.light.moved();
  }
  private take(it: Thing) {
    for (const p of it.parts) p.pool.take(p.id);
    it.parts.length = 0;
    this.wheels.delete(it);
    this.light.moved();
  }
  /** Out of the calls that it was in and into the ones where it belongs now. */
  again(it: Thing) {
    this.take(it);
    this.place(it);
  }
  lose(it: Thing) {
    const i = this.all.indexOf(it);
    if (i < 0) return;
    this.all[i] = this.all[this.all.length - 1];
    this.all.pop();
    this.take(it);
    for (const l of it.lamps) l.it.drop();
  }

  private goes(it: Thing, part: Part, was: BufferGeometry, t: number) {
    if (this.past.length >= PAST.most || part.form.way === 'glass' || part.form.way === 'falls') return;
    const pool = this.pool('ghost', false);
    const id = pool.put(pool.shape(asLeaf(was)));
    this.past.push({ it, part, id, from: t });
    this.fades(t);
  }
  private fades(t: number) {
    const { past } = this;
    if (!past.length) return;
    const pool = this.pool('ghost', false);
    for (let k = past.length - 1; k >= 0; k--) {
      const { it, part, id, from } = past[k];
      const left = 1 - (t - from) / PAST.lasts;
      if (left > 0 && left <= 1 && !it.hidden && it.there === 1 && it.parts.includes(part)) {
        part.pool.mesh.getMatrixAt(part.id, M);
        pool.mesh.setMatrixAt(id, M);
        pool.mesh.setColorAt(id, O.set(it.rgb.r, it.rgb.g, it.rgb.b, own(it.seed, Math.min(0.99, left), it.light)));
        continue;
      }
      pool.take(id);
      past[k] = past[past.length - 1];
      past.pop();
    }
  }

  update(t: number, camera: PerspectiveCamera) {
    this.fades(t);
    for (const it of this.wheels) if (!it.hidden) it.turn(t);
    // A few of them in each picture: nobody sees that a tree far away waits three pictures for its leaves.
    const { all, how } = this;
    const eye = V.setFromMatrixPosition(camera.matrixWorld);
    // A long lens brings things nearer.
    const lens = Math.tan((camera.fov * Math.PI) / 360) / 0.55;
    const step = Math.max(1, Math.ceil(all.length / 400));
    if (this.turn % step === 0) {
      const over = this.seen / FULL[how];
      if (over > 1) this.room = Math.max(CLOSEST, this.room * Math.max(0.8, over ** -0.5));
      else if (over < 0.75) this.room = Math.min(1, this.room * 1.03);
      this.seen = 0;
    }
    this.view.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (let i = this.turn % step; i < all.length; i += step) {
      const it = all[i];
      const off = (it.middle.distanceTo(eye) * lens) / it.r;
      // What is right in front of the eye never gives way.
      const [least] = NEAR[how];
      const far = off > least ? least + (off - least) / this.room : off;
      // It goes to a finer shape a little later than it left it, so that nothing goes back and forth.
      let level = 0;
      for (const [k, from] of NEAR[how].entries()) if (far > from * (it.r < SMALL ? LONGER[k] : 1) * (it.level > k ? 0.93 : 1)) level = k + 1;
      const hidden = far > GONE[how] * (it.hidden ? 0.95 : 1);
      if (level !== it.level) {
        const was = it.level;
        it.level = level;
        for (const p of it.parts) {
          const g = this.shape(p.form, it.model, level);
          // The first pictures of a world only find out how far everything is.
          if (was < 3 && level < 3 && it.there === 1 && this.turn > 12) this.goes(it, p, this.shape(p.form, it.model, was), t);
          // What is seen through is drawn as leaves are, and every shape in that call has what they have.
          p.pool.mesh.setGeometryIdAt(p.id, p.pool.shape(it.there < 1 ? asLeaf(g) : g));
        }
      }
      S.center.copy(it.middle);
      S.radius = it.r;
      if (!hidden && this.view.intersectsSphere(S)) for (const p of it.parts) this.seen += this.shape(p.form, it.model, level).getIndex()!.count / 3;
      if (hidden !== it.hidden) {
        it.hidden = hidden;
        for (const p of it.parts) p.pool.mesh.setVisibleAt(p.id, !hidden);
      }
    }
    this.turn++;
  }
  /**
   * The first thing on a line, by the triangles that are drawn when it is far away. It is looked for only among those whose
   * round the line goes through, the nearest first.
   */
  pick(from: Vector3, way: Vector3, which?: (it: Placed) => boolean): { it: Placed; at: Vector3; way: Vector3; far: number } | null {
    const near: { it: Thing; from: number }[] = [];
    for (const it of this.all) {
      if (it.hidden || (which && !which(it))) continue;
      const along = V.subVectors(it.middle, from).dot(way);
      const off = V.lengthSq() - along * along;
      if (off > it.r * it.r) continue;
      const half = Math.sqrt(it.r * it.r - off);
      if (along + half > 0) near.push({ it, from: along - half });
    }
    near.sort((a, b) => a.from - b.from);
    let best: { it: Placed; at: Vector3; way: Vector3; far: number } | null = null;
    for (const { it, from: begins } of near) {
      if (best && begins > best.far) break;
      // In the measures of the piece, where the line is as long as it was: what is found is as far away here as there.
      M.copy(it.at).invert();
      const o = from.clone().applyMatrix4(M);
      const d = from.clone().add(way).applyMatrix4(M).sub(o);
      for (const form of it.model.forms) {
        const got = through(this.shape(form, it.model, 1), o, d, best?.far ?? Infinity);
        if (!got) continue;
        const normal = got.normal.applyMatrix3(new Matrix3().getNormalMatrix(it.at)).normalize();
        if (normal.dot(way) > 0) normal.negate();
        best = { it, at: from.clone().addScaledVector(way, got.far), way: normal, far: got.far };
      }
    }
    return best;
  }
  /** What is drawn of a thing, for a line around it. */
  forms(it: Placed): { leaf: boolean; shape: BufferGeometry }[] {
    const t = it as Thing;
    return t.model.forms.map((form) => ({ leaf: form.way === 'leaf', shape: this.shape(form, t.model, t.level) }));
  }
  /** Where it is. */
  where(it: Placed): Matrix4 {
    return (it as Thing).at;
  }
  /** Its middle and how far it goes from there. */
  round(it: Placed): { middle: Vector3; r: number } {
    const { middle, r } = it as Thing;
    return { middle, r };
  }

  detail(is: Detail) {
    this.how = is;
  }
  /** What each thing costs where it is now, for whoever wants to know why a picture is slow. */
  cost(sees: (middle: Vector3, r: number) => boolean) {
    return this.all
      .filter((it) => !it.hidden && it.there > 0 && sees(it.middle, it.r))
      .map((it) => ({ piece: it.piece, level: it.level, triangles: it.parts.reduce((n, p) => n + this.shape(p.form, it.model, it.level).getIndex()!.count / 3, 0) }));
  }
  drop() {
    for (const it of this.all) for (const l of it.lamps) l.it.drop();
    this.all.length = 0;
    for (const p of this.pools.values()) p.drop();
    for (const m of this.models.values())
      for (const f of m.forms) for (const g of new Set(f.shapes)) g?.dispose();
    this.node.removeFromParent();
  }
}

/** The nearest triangle that a line goes through, from either side. */
function through(g: BufferGeometry, o: Vector3, d: Vector3, most: number): { far: number; normal: Vector3 } | null {
  const [p, index] = [g.getAttribute('position').array, g.getIndex()!.array];
  let far = most;
  let found = -1;
  for (let k = 0; k < index.length; k += 3) {
    const [a, b, c] = [index[k] * 3, index[k + 1] * 3, index[k + 2] * 3];
    const [ax, ay, az] = [p[a], p[a + 1], p[a + 2]];
    const [ux, uy, uz] = [p[b] - ax, p[b + 1] - ay, p[b + 2] - az];
    const [vx, vy, vz] = [p[c] - ax, p[c + 1] - ay, p[c + 2] - az];
    const [hx, hy, hz] = [d.y * vz - d.z * vy, d.z * vx - d.x * vz, d.x * vy - d.y * vx];
    const det = ux * hx + uy * hy + uz * hz;
    if (Math.abs(det) < 1e-12) continue;
    const [sx, sy, sz] = [o.x - ax, o.y - ay, o.z - az];
    const u = (sx * hx + sy * hy + sz * hz) / det;
    if (u < 0 || u > 1) continue;
    const [qx, qy, qz] = [sy * uz - sz * uy, sz * ux - sx * uz, sx * uy - sy * ux];
    const v = (d.x * qx + d.y * qy + d.z * qz) / det;
    if (v < 0 || u + v > 1) continue;
    const t = (vx * qx + vy * qy + vz * qz) / det;
    if (t > 0 && t < far) [far, found] = [t, k];
  }
  if (found < 0) return null;
  const at = (n: number) => new Vector3(p[index[found + n] * 3], p[index[found + n] * 3 + 1], p[index[found + n] * 3 + 2]);
  const a = at(0);
  return { far, normal: at(1).sub(a).cross(at(2).sub(a)) };
}

/** A shape as every call wants it: with an index, and with colours and what goes with them in four bytes each. */
function whole(g: BufferGeometry, surface: Surface): BufferGeometry {
  const n = g.getAttribute('position').count;
  if (!g.getIndex()) g.setIndex(new BufferAttribute(Uint32Array.from({ length: n }, (_, i) => i), 1));
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  if ((surface === 'leaf' || surface === 'falls') && !g.getAttribute('cut')) g.setAttribute('cut', new BufferAttribute(new Uint8Array(n * 4), 4, true));
  if (g.getAttribute('more')) return g;
  const byte = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 255);
  const [normal, color, tint, sway] = ['normal', 'color', 'tint', 'sway'].map((k) => g.getAttribute(k));
  const [N, C, W] = [new Int8Array(n * 4), new Uint8Array(n * 4).fill(255), new Uint8Array(n * 4)];
  const c = new Color();
  for (let i = 0; i < n; i++) {
    N.set([normal.getX(i) * 127, normal.getY(i) * 127, normal.getZ(i) * 127], i * 4);
    if (color) {
      // Whoever makes a shape with three.js gives its colours in linear light.
      c.fromBufferAttribute(color as BufferAttribute, i).convertLinearToSRGB();
      C.set([byte(c.r), byte(c.g), byte(c.b)], i * 4);
    }
    W.set([byte(tint ? tint.getX(i) : color ? 0 : 1), byte(sway?.getX(i) ?? 0), surface === 'metal' ? 220 : 0, surface === 'glow' ? 127 : 0], i * 4);
  }
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'cut') g.deleteAttribute(k);
  g.setAttribute('normal', new BufferAttribute(N, 4, true));
  g.setAttribute('color', new BufferAttribute(C, 4, true));
  g.setAttribute('more', new BufferAttribute(W, 4, true));
  return g;
}

/**
 * What is seen through is drawn as leaves are, and every shape in that call has a `cut`. The shape itself stays as it is: it is
 * also in the call of what is hard, where all of them have the same or none is drawn.
 */
const LEAVES = new WeakMap<BufferGeometry, BufferGeometry>();
function asLeaf(g: BufferGeometry): BufferGeometry {
  if (g.getAttribute('cut')) return g;
  let it = LEAVES.get(g);
  if (it) return it;
  it = new BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) it.setAttribute(name, a);
  it.setIndex(g.getIndex());
  LEAVES.set(g, whole(it, 'leaf'));
  return it;
}

/** Many shapes in one. */
function join(all: BufferGeometry[]): BufferGeometry {
  if (all.length === 1) return all[0];
  const g = all[0].clone();
  for (const name of ['position', 'normal', 'color', 'more', ...(all[0].getAttribute('cut') ? ['cut'] : [])]) {
    const from = all.map((x) => x.getAttribute(name) as BufferAttribute);
    const Kind = from[0].array.constructor as Float32ArrayConstructor;
    const out = new Kind(from.reduce((n, a) => n + a.array.length, 0));
    let at = 0;
    for (const a of from) {
      out.set(a.array, at);
      at += a.array.length;
    }
    g.setAttribute(name, new BufferAttribute(out, from[0].itemSize, from[0].normalized));
  }
  const index = new Uint32Array(all.reduce((n, x) => n + x.getIndex()!.count, 0));
  let [at, base] = [0, 0];
  for (const x of all) {
    const i = x.getIndex()!;
    for (let k = 0; k < i.count; k++) index[at++] = i.getX(k) + base;
    base += x.getAttribute('position').count;
  }
  g.setIndex(new BufferAttribute(index, 1));
  return g;
}

export const makeThings = (light: WorldLight) => new WorldThings(light);
