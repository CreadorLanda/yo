import { Group, InstancedMesh, Matrix4, MeshBasicMaterial, SphereGeometry, Color, Vector3, type Object3D, type PerspectiveCamera } from 'three';
import type { Effects, Light, Puff } from './seen.ts';

/** Small balls in the place of effects, until `seen/effects.ts` is there. This file goes away with it. */
export function makeEffects(light: Light): Effects {
  const MOST = 240;
  const node = new Group();
  const mesh = new InstancedMesh(new SphereGeometry(1, 8, 6), new MeshBasicMaterial({ transparent: true, opacity: 0.9 }), MOST);
  mesh.frustumCulled = false;
  node.add(mesh);
  const all = Array.from({ length: MOST }, () => ({ at: new Vector3(), v: new Vector3(), left: 0, size: 0 }));
  let next = 0;
  const [m, c] = [new Matrix4(), new Color()];
  for (let i = 0; i < MOST; i++) mesh.setMatrixAt(i, m.makeScale(0, 0, 0));
  const COLORS: Partial<Record<Puff, string>> = { dust: 'sand', splash: 'snow', sparkle: 'sun', confetti: 'pop', smoke: 'stone', ring: 'main', hit: 'snow', leaves: 'leaf', petals: 'rose', bubbles: 'sky' };
  return {
    node,
    puff(kind, at, how = {}) {
      const many = Math.round((kind === 'confetti' ? 40 : 10) * (how.much ?? 1));
      c.setRGB(...light.color(how.color ?? COLORS[kind] ?? 'main'));
      for (let i = 0; i < many; i++) {
        const p = all[next];
        p.at.copy(at);
        p.v.set((Math.random() - 0.5) * 4, Math.random() * 4, (Math.random() - 0.5) * 4);
        if (kind === 'dust') p.v.multiplyScalar(0.4);
        p.left = 0.5 + Math.random() * 0.4;
        p.size = 0.04 + Math.random() * 0.05;
        mesh.setColorAt(next, c);
        next = (next + 1) % MOST;
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    trail: (_of: Object3D) => () => {},
    words() {},
    update(_t: number, dt: number, _camera: PerspectiveCamera) {
      all.forEach((p, i) => {
        if (p.left <= 0) return;
        p.left -= dt;
        p.v.y -= 9 * dt;
        p.at.addScaledVector(p.v, dt);
        const s = p.left > 0 ? p.size * Math.min(1, p.left * 4) : 0;
        mesh.setMatrixAt(i, m.makeScale(s, s, s).setPosition(p.at));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
    drop() {
      mesh.geometry.dispose();
      (mesh.material as MeshBasicMaterial).dispose();
      node.removeFromParent();
    },
  };
}
