// The picture on the card, and where a shot goes over it. The scene and the
// camera are always the same ones, so a line worked out here lands on the goal
// of the picture that somebody else's phone shows.
import { PerspectiveCamera, Vector3 } from 'three';
import type { Level } from './match';
import { at, type Path } from './path';
import { clamp } from './shape';

/** How wide the picture is for its height: a tall phone. */
export const SHAPE = 9 / 19.5;
export const SCENE: Level = {
  id: 0,
  name: ['', ''],
  ball: [-0.25, 13.4],
  mates: [{ at: [-2.45, 9.2] }],
  foes: [{ at: [-0.95, 6.6] }, { at: [1.0, 7.3] }],
  keeper: 0.5,
  aims: ['goal', 'bend', 'corner'],
};
/** Whoever shoots waits to one side, out of the way of every line. */
export const RUN_UP = { x: 1.25, z: 14.5 };
/** From far away with a long lens, so that whoever shoots and the goal are both large. */
export const EYE = { pos: new Vector3(-0.9, 6.1, 32), look: new Vector3(0.1, 0.55, 0), fov: 29 };

/** Where a shot goes over the picture: from the ball in it, to where the real one went in. In thousandths, across and down. */
export function thread(p: Path, n = 26): [number, number][] {
  const cam = new PerspectiveCamera(EYE.fov, SHAPE, 0.1, 100);
  cam.position.copy(EYE.pos);
  cam.lookAt(EYE.look);
  cam.updateMatrixWorld();
  const a = new Vector3(SCENE.ball[0], p.a.y, SCENE.ball[1]),
    here = Math.hypot(p.b.x - p.a.x, p.b.z - p.a.z) || 1,
    there = Math.hypot(p.b.x - a.x, p.b.z - a.z);
  let line: [number, number][] = [];
  // The same bend for the way it has to go here, or as much of it as the picture holds.
  for (let k = 1; k >= 0; k -= 0.05) {
    const q: Path = { ...p, a, lat: p.lat.map((v) => (v * there * k) / here) };
    line = Array.from({ length: n + 1 }, (_, i) => {
      const v = at(q, i / n, new Vector3()).project(cam);
      return [(v.x + 1) / 2, (1 - v.y) / 2];
    });
    if (line.every(([x]) => x > 0.06 && x < 0.94)) break;
  }
  return line.map((v) => v.map((c) => Math.round(clamp(c) * 1000)) as [number, number]);
}
