import { MathUtils, PerspectiveCamera, Vector3 } from 'three';

/**
 * Where the world is looked at from. It turns around what is under the pointer, goes to where the wheel says, flies with the
 * keys, and arrives a little after the hand, as something with weight does.
 */
const { clamp, degToRad } = MathUtils;
const [NEAREST, FURTHEST] = [1.4, 420];
/** How quickly it gets to where it was sent. */
const WEIGHT = 15;
const [A, B, C] = [new Vector3(), new Vector3(), new Vector3()];

type View = { at: Vector3; yaw: number; pitch: number; far: number };
const copy = (v: View): View => ({ ...v, at: v.at.clone() });

export class Eye {
  readonly camera = new PerspectiveCamera(50, 1, 0.1, 1600);
  /** What it looks at, how it is turned, and how far away it is: where it goes to, and where it is now. */
  private to: View = { at: new Vector3(), yaw: 30, pitch: 28, far: 34 };
  private is = copy(this.to);
  private readonly speed = new Vector3();
  /** The keys that are down, along, up and ahead. */
  readonly flies = new Vector3();
  fast = false;
  /** Never under the ground, or one sees the world from below. */
  floor: (x: number, z: number) => number = () => -Infinity;

  constructor(private readonly calm: () => boolean) {}

  get focus(): Vector3 {
    return this.is.at;
  }
  get far(): number {
    return this.is.far;
  }
  /** Degrees around `y` that it looks to: 0 is +z, as for a person. */
  get ahead(): number {
    return this.is.yaw + 180;
  }
  get at(): Vector3 {
    return this.camera.position;
  }
  private place(v: View, out: Vector3): Vector3 {
    const [y, p] = [degToRad(v.yaw), degToRad(v.pitch)];
    return out.set(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)).multiplyScalar(v.far).add(v.at);
  }

  /** Turns, by degrees. `around`: what stays where it is on the screen; its own place, when it only looks around. */
  turn(across: number, down: number, around: Vector3 | null) {
    const { to } = this;
    const pivot = around ?? this.place(to, new Vector3());
    const from = this.place(to, A).sub(pivot);
    const focus = B.subVectors(to.at, pivot);
    const pitch = clamp(to.pitch + down, -72, 88);
    const by = degToRad(across);
    const lean = degToRad(pitch - to.pitch);
    // Down and up is around the line that goes across the picture.
    const side = C.set(Math.cos(degToRad(to.yaw)), 0, -Math.sin(degToRad(to.yaw)));
    for (const v of [from, focus]) v.applyAxisAngle(side, -lean).applyAxisAngle(UP, by);
    to.at.addVectors(pivot, focus);
    to.yaw += across;
    to.pitch = pitch;
  }
  /** Nearer or further, to a place that stays under the pointer. */
  zoom(much: number, towards: Vector3 | null) {
    const { to } = this;
    const far = clamp(to.far * much, NEAREST, FURTHEST);
    const k = far / to.far;
    if (towards) to.at.lerpVectors(towards, to.at, k);
    // One that cannot get any nearer goes on ahead.
    if (far === NEAREST && much < 1 && towards) to.at.lerp(towards, 0.12);
    to.far = far;
  }
  /** Moves with the hand, so that what was taken stays under it. In parts of the height of the picture. */
  pan(x: number, y: number, depth: number) {
    const { to, camera } = this;
    const k = 2 * Math.tan(degToRad(camera.fov / 2)) * depth;
    to.at.addScaledVector(A.setFromMatrixColumn(camera.matrixWorld, 0), -x * k).addScaledVector(A.setFromMatrixColumn(camera.matrixWorld, 1), y * k);
  }
  /** Goes to see something whole. */
  look(at: Vector3, r: number, how: { yaw?: number; pitch?: number; now?: boolean } = {}) {
    const { to, camera } = this;
    const half = Math.min(degToRad(camera.fov / 2), Math.atan(Math.tan(degToRad(camera.fov / 2)) * camera.aspect));
    to.at.copy(at);
    to.far = clamp((r / Math.sin(half)) * 1.12, NEAREST, FURTHEST);
    // The short way around.
    if (how.yaw !== undefined) to.yaw += ((((how.yaw - to.yaw) % 360) + 540) % 360) - 180;
    if (how.pitch !== undefined) to.pitch = how.pitch;
    if (how.now) this.is = copy(to);
  }
  /** So far away from what it looks at, at once. */
  stand(far: number) {
    this.to.far = clamp(far, NEAREST, FURTHEST);
    this.is = copy(this.to);
  }
  /** From one place, looking at another. */
  from(eye: Vector3, at: Vector3) {
    const d = A.subVectors(eye, at);
    const far = Math.max(0.5, d.length());
    this.to = { at: at.clone(), far, yaw: MathUtils.radToDeg(Math.atan2(d.x, d.z)), pitch: MathUtils.radToDeg(Math.asin(clamp(d.y / far, -1, 1))) };
    this.is = copy(this.to);
  }
  keep(): readonly number[] {
    const { at, yaw, pitch, far } = this.to;
    return [at.x, at.y, at.z, yaw, pitch, far].map((v) => Math.round(v * 100) / 100);
  }
  back(kept: unknown): boolean {
    if (!Array.isArray(kept) || kept.length !== 6 || !kept.every((v) => typeof v === 'number' && Number.isFinite(v))) return false;
    const [x, y, z, yaw, pitch, far] = kept as number[];
    this.to = { at: new Vector3(x, y, z), yaw, pitch: clamp(pitch, -72, 88), far: clamp(far, NEAREST, FURTHEST) };
    this.is = copy(this.to);
    return true;
  }

  size(wide: number, high: number) {
    this.camera.aspect = wide / Math.max(1, high);
    this.camera.updateProjectionMatrix();
  }
  /** Whether it is still on its way. */
  update(dt: number): boolean {
    const { to, is, camera, flies, speed } = this;
    // Flying is quicker from far away, where there is more to cross.
    const pace = clamp(to.far * 0.9, 7, 90) * (this.fast ? 2.6 : 1);
    const y = degToRad(to.yaw);
    A.set(-Math.sin(y) * flies.z + Math.cos(y) * flies.x, flies.y, -Math.cos(y) * flies.z - Math.sin(y) * flies.x);
    if (A.lengthSq() > 1) A.normalize();
    speed.lerp(A.multiplyScalar(pace), 1 - Math.exp(-dt * 9));
    to.at.addScaledVector(speed, dt);
    const at = this.place(to, B);
    const low = this.floor(at.x, at.z) + 0.6;
    if (at.y < low) to.at.y += low - at.y;

    const k = this.calm() ? 1 : 1 - Math.exp(-dt * WEIGHT);
    const was = is.at.distanceToSquared(to.at) + (is.yaw - to.yaw) ** 2 + (is.pitch - to.pitch) ** 2 + (is.far - to.far) ** 2;
    is.at.lerp(to.at, k);
    is.yaw += (to.yaw - is.yaw) * k;
    is.pitch += (to.pitch - is.pitch) * k;
    is.far *= (to.far / is.far) ** k;
    this.place(is, camera.position);
    camera.lookAt(is.at);
    camera.updateMatrixWorld();
    return was > 1e-6 || speed.lengthSq() > 1e-4;
  }
}
const UP = new Vector3(0, 1, 0);
