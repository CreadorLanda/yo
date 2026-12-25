// The way of a ball that was drawn: from one point to another, bending to a side
// and rising as a real one would in the time it takes.
import { Vector3 } from 'three';
import { clamp, lerp } from './shape';

export const R = 0.145;
export const N = 32;
export type Kind = 'shot' | 'pass' | 'ground';
export type Path = { a: Vector3; b: Vector3; lat: Float32Array; h: number; T: number; kind: Kind; to: number; bend: number; speed: number };

export function makePath(a: Vector3, b: Vector3, lat: ArrayLike<number>, speed: number, kind: Kind, to = -1): Path {
  const flat = Math.max(1e-3, Math.hypot(b.x - a.x, b.z - a.z)),
    l = new Float32Array(N + 1);
  let bend = 0;
  for (let i = 0; i <= N; i++) {
    l[i] = clamp(lat[i] ?? 0, -0.34 * flat, 0.34 * flat);
    if (Math.abs(l[i]) > Math.abs(bend)) bend = l[i];
  }
  l[0] = l[N] = 0;
  const T = (flat * (1 + 1.6 * (bend / flat) ** 2)) / speed;
  // What gravity asks for a ball that takes this long; a rolling pass stays low.
  const h = kind === 'ground' ? 0 : kind === 'pass' ? Math.min(0.16, 0.16 * flat * 0.1) : (9.8 * T * T) / 8;
  return { a: a.clone(), b: b.clone(), lat: l, h, T, kind, to, bend, speed };
}

/** Where it is at `s`, from 0 to 1. */
export function at(p: Path, s: number, o: Vector3) {
  const dx = p.b.x - p.a.x,
    dz = p.b.z - p.a.z,
    L = Math.hypot(dx, dz) || 1,
    k = clamp(s) * N,
    i = Math.min(N - 1, Math.floor(k)),
    l = lerp(p.lat[i], p.lat[i + 1], k - i);
  return o.set(p.a.x + dx * s - (dz / L) * l, Math.max(R, lerp(p.a.y, p.b.y, s) + 4 * p.h * s * (1 - s)), p.a.z + dz * s + (dx / L) * l);
}
const U = new Vector3();
/** How fast it goes there, in metres a second. */
export function pace(p: Path, s: number, o: Vector3) {
  const e = 0.02,
    s0 = Math.max(0, s - e),
    s1 = Math.min(1, s + e);
  at(p, s1, o);
  at(p, s0, U);
  return o.sub(U).divideScalar((s1 - s0) * p.T);
}
/** A simple bend, for whoever plays without a finger. */
export const arc = (amount: number, lean = 0) =>
  Float32Array.from({ length: N + 1 }, (_, i) => {
    const s = i / N;
    return amount * 4 * s * (1 - s) * (1 + lean * (s - 0.5));
  });
