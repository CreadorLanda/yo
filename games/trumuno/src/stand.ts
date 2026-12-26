// Where the eye is while a line is drawn: behind the ball, looking at the goal, and
// as far back and turned as much as it takes for whoever the ball can go to.
import { Vector3 } from 'three';
import type { Match } from './match';
import { clamp, lerp, smooth } from './shape';

const D = new Vector3(),
  P = new Vector3();
/** How far behind the ball, at the least and at the most. */
const BACK = { least: 5.1, most: 15 };
/** Half a body, and what is left free at the edge of the picture. */
const BODY = 0.42,
  EDGE = 0.93;

export type Stand = { pos: Vector3; look: Vector3; fov: number };

export function stand(m: Match, wide: number, out: Stand = { pos: new Vector3(), look: new Vector3(), fov: 54 }): Stand {
  const q = m.ball.p,
    d = D.set(-q.x, 0, -q.z).normalize(),
    far = Math.hypot(q.x, q.z);
  let up = lerp(2.45, 3.05, smooth(12, 26, far)),
    fov = lerp(54, 47, smooth(17, 30, far)) + (wide > 0.7 ? -6 : 0),
    back = BACK.least,
    turn = 0;
  // Those in front: a mate behind the ball can still have it, and is not looked for.
  const mates = m.mates().filter((o) => (o.at.x - q.x) * d.x + (o.at.z - q.z) * d.z > 0);
  for (; ; back += 0.4) {
    const half = Math.atan(Math.tan((fov * Math.PI) / 360) * wide * EDGE);
    // To each side of straight on, from here. The middle of the goal is straight on.
    let lo = 0,
      hi = 0;
    const see = (x: number, z: number, r: number) => {
      const ax = x - (q.x - d.x * back),
        az = z - (q.z - d.z * back),
        along = ax * d.x + az * d.z,
        a = Math.atan2(ax * -d.z + az * d.x, along),
        b = Math.atan2(r, along);
      lo = Math.min(lo, a - b);
      hi = Math.max(hi, a + b);
    };
    see(q.x, q.z, BODY);
    if (mates.length) see(m.me.at.x, m.me.at.z, BODY);
    for (const o of mates) {
      see(o.at.x, o.at.z, BODY);
      m.soon(o, 0.8, P);
      see(P.x, P.z, BODY);
    }
    turn = clamp(0, hi - half, Math.max(hi - half, lo + half));
    if (hi - lo <= 2 * half || back >= BACK.most) break;
  }
  up += (back - BACK.least) * 0.16;
  // Turned to that side, the ball is still all in the picture, above the edge at the bottom.
  const c = Math.cos(turn),
    s = Math.sin(turn),
    reach = back + 9;
  out.pos.set(q.x - d.x * back, up, q.z - d.z * back);
  out.look.set(out.pos.x + (d.x * c - d.z * s) * reach, 0.8, out.pos.z + (d.z * c + d.x * s) * reach);
  const down = Math.atan2(up, back - 0.2) - Math.atan2(up - 0.8, reach);
  fov = Math.max(fov, ((down * 180) / Math.PI + 1.5) * 2);
  out.fov = fov;
  return out;
}
