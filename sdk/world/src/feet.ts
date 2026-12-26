import { Matrix4, Vector3 } from 'three';
import type { Made } from './piece.ts';

/**
 * Where a thing presses on the ground: no grass grows there, and the earth is darker around it. The game and the editor ask
 * the same, so that a wall that is moved leaves the ground as if it had never been there.
 */
export function feetOf(made: Pick<Made, 'solid'>, at: Matrix4): { at: Vector3; r: number }[] {
  const out: { at: Vector3; r: number }[] = [];
  const [x, , z] = [0, 4, 8].map((k) => Math.hypot(at.elements[k], at.elements[k + 1], at.elements[k + 2]));
  for (const s of made.solid) {
    if (s.kind !== 'post' && s.kind !== 'box') continue;
    const foot = new Vector3(...(s.at ?? [0, 0, 0]));
    if (s.kind === 'box') foot.y -= s.half[1];
    if (foot.y > 0.6) continue;
    const [a, b] = s.kind === 'box' ? [s.half[0] * x, s.half[2] * z] : [s.r * x, s.r * z];
    const [r, long] = [Math.min(a, b), Math.max(a, b)];
    if (long < r * 1.5) {
      out.push({ at: foot.applyMatrix4(at), r });
      continue;
    }
    // A wall is a row of feet.
    for (let u = -long + r; u <= long - r + 0.01; u += Math.max(0.3, r)) {
      const p = foot.clone();
      if (a > b) p.x += u / x;
      else p.z += u / z;
      out.push({ at: p.applyMatrix4(at), r });
    }
  }
  return out;
}
