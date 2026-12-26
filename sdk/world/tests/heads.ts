import type { BufferGeometry } from 'three';
import { hairline, IS, SIZE } from '../src/seen/body';

export type Hit = { r: number; is: number };
export type Ray = { az: number; el: number };
const DEG = Math.PI / 180;
const C = SIZE.head;

/** From where the head is looked at: all around, from a little over the line where hair begins up to the crown. */
export const RAYS: Ray[] = [8, 14, 22, 32, 44, 58, 74].flatMap((over) =>
  Array.from({ length: 40 }, (_, k) => k * 9 + over).flatMap((az) => {
    const el = hairline(az % 360) + over;
    return el < 86 ? [{ az: az % 360, el }] : [];
  }),
);

/** What is met first on the way to the middle of the head, from outside: how far from the middle, and what it is. */
export function looksAt(g: BufferGeometry, rays: readonly Ray[] = RAYS, keep: (is: number) => boolean = () => true): (Hit | null)[] {
  const [p, more, i] = [g.getAttribute('position').array, g.getAttribute('more'), g.getIndex()!.array];
  const tris: number[] = [];
  for (let k = 0; k < i.length; k += 3) if ([0, 1, 2].every((o) => p[i[k + o] * 3 + 1] > C - 0.32) && keep(more.getX(i[k]))) tris.push(k);
  return rays.map(({ az, el }) => {
    const [dx, dy, dz] = [Math.sin(az * DEG) * Math.cos(el * DEG), Math.sin(el * DEG), Math.cos(az * DEG) * Math.cos(el * DEG)];
    let best: Hit | null = null;
    for (const k of tris) {
      const [a, b, c] = [i[k] * 3, i[k + 1] * 3, i[k + 2] * 3];
      const [ax, ay, az_] = [p[a], p[a + 1] - C, p[a + 2]];
      const [ux, uy, uz] = [p[b] - ax, p[b + 1] - C - ay, p[b + 2] - az_];
      const [vx, vy, vz] = [p[c] - ax, p[c + 1] - C - ay, p[c + 2] - az_];
      const [hx, hy, hz] = [dy * vz - dz * vy, dz * vx - dx * vz, dx * vy - dy * vx];
      const det = ux * hx + uy * hy + uz * hz;
      if (Math.abs(det) < 1e-12) continue;
      const u = (-ax * hx - ay * hy - az_ * hz) / det;
      if (u < 0 || u > 1) continue;
      const [qx, qy, qz] = [-ay * uz + az_ * uy, -az_ * ux + ax * uz, -ax * uy + ay * ux];
      const v = (dx * qx + dy * qy + dz * qz) / det;
      if (v < 0 || u + v > 1) continue;
      const r = (vx * qx + vy * qy + vz * qz) / det;
      if (r > (best?.r ?? 0)) best = { r, is: more.getX(i[k]) };
    }
    return best;
  });
}
/** Whether what is seen there is skin, where it should be hair. */
export const bare = (hit: Hit | null) => !hit || hit.is === IS.face || hit.is === IS.skin;
