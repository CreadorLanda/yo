import { Matrix4, Quaternion, Vector3, Euler, type PerspectiveCamera, type Scene, type WebGLRenderer } from 'three';
import type { Land, Sky, SkyLook, Thing } from '../../src/format.ts';
import { heightOf, surface } from '../../src/land.ts';
import { lookFor } from '../../src/look.ts';
import { PIECES } from '../../src/pieces/index.ts';
import type { Made } from '../../src/piece.ts';
import type { Now, Theme } from '../../src/seen.ts';
import { makeAir } from '../../src/seen/air.ts';
import { makeGround } from '../../src/seen/ground.ts';
import { makeLight } from '../../src/seen/light.ts';
import { makePeople } from '../../src/seen/people.ts';
import { makeThings } from '../../src/seen/things.ts';

type Json = { land?: Omit<Land, 'heights' | 'paint'> & { heights: string; paint: string }; sky: Partial<Sky>; starts: { at: [number, number, number]; turn: number }[]; things: Thing[] };
const bytes = (b: string) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
export function landOf(j: Json): Land | null {
  if (!j.land) return null;
  const h = new Int16Array(bytes(j.land.heights).buffer);
  return { ...j.land, heights: Float32Array.from(h, (v) => v / 100), paint: bytes(j.land.paint) };
}
export const luckOf = (id: string) => ([...id].reduce((n, l) => (Math.imul(n, 33) ^ l.charCodeAt(0)) >>> 0, 5381) % 997) / 997;

/** A whole world with nothing that decides in it: only what is seen. */
export function place(gl: WebGLRenderer, scene: Scene, json: Json, theme: Theme, over: Partial<Sky>, people: number) {
  const sky: Sky = { look: 'theme' as SkyLook, clouds: 0.4, haze: 0.3, wind: 0.35, ...json.sky, ...over };
  const land = landOf(json);
  const light = makeLight(gl, sky.look, theme, sky, false);
  const things = makeThings(light);
  const ground = land ? makeGround(land, light) : null;
  const air = makeAir(sky, light, land?.beyond ?? 'nothing', land ? land.water : null);
  const crowd = makePeople(light, Math.max(1, people));
  const placed: { piece: string; at: Matrix4; spots: Made['spots'] }[] = [];
  scene.add(light.node, things.node, air.node, crowd.node);
  if (ground) scene.add(ground.node);
  for (const t of json.things) {
    const piece = PIECES[t.piece];
    if (!piece) {
      console.log('no such piece', t.piece);
      continue;
    }
    const s = t.size ?? 1;
    const q = new Quaternion().setFromEuler(new Euler(((t.tilt?.[0] ?? 0) * Math.PI) / 180, ((t.turn ?? 0) * Math.PI) / 180, ((t.tilt?.[1] ?? 0) * Math.PI) / 180, 'YXZ'));
    const scale = new Vector3(...(typeof s === 'number' ? ([s, s, s] as const) : s));
    const moves = !!(t.does?.move || t.does?.spin || t.does?.swing);
    const it = things.add(piece, { at: new Matrix4().compose(new Vector3(...t.at), q, scale), with: t.with, color: t.color, seed: luckOf(t.id), moves });
    placed.push({ piece: t.piece, at: new Matrix4().compose(new Vector3(...t.at), q, scale), spots: it.made.spots });
    if (ground && !moves) for (const k of it.made.solid) if (k.kind === 'post' || k.kind === 'box') {
      const at = new Vector3(...(k.at ?? [0, 0, 0]));
      if (k.kind === 'box') at.y -= k.half[1];
      if (at.y > 0.6) continue;
      const r = k.kind === 'post' ? k.r : Math.min(k.half[0], k.half[2]);
      at.multiply(scale).applyQuaternion(q).add(new Vector3(...t.at));
      if (k.kind === 'box' && Math.max(k.half[0], k.half[2]) > r * 1.5) {
        const long = Math.max(k.half[0], k.half[2]);
        const along = new Vector3(k.half[0] > k.half[2] ? 1 : 0, 0, k.half[0] > k.half[2] ? 0 : 1).applyQuaternion(q);
        for (let u = -long + r; u <= long - r + 0.01; u += Math.max(0.3, r)) ground.under(at.clone().addScaledVector(along, u), r);
      } else ground.under(at, r);
    }
  }
  const top = land ? surface(land) : null;
  const high = (x: number, z: number) => (top ? heightOf(top, x, z) : 0);
  const bodies = Array.from({ length: people }, (_, k) => ({ body: crowd.join(lookFor(`somebody ${k}`)), now: { at: new Vector3(), turn: 0, doing: 'stand', speed: 0, rise: 0 } as Now }));
  return {
    light,
    things,
    ground,
    air,
    crowd,
    bodies,
    high,
    land,
    placed,
    update(t: number, dt: number, around: Vector3, camera: PerspectiveCamera) {
      for (const b of bodies) b.body.show(b.now);
      light.update(t, around, camera);
      ground?.update(t, dt, around, bodies.map((b) => b.now.at), camera);
      things.update(t, camera);
      crowd.update(t, dt, camera);
      air.update(t, dt, camera);
    },
  };
}
