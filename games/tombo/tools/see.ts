import { BufferAttribute, BufferGeometry, Mesh, PerspectiveCamera, PlaneGeometry, Scene, Vector3, WebGLRenderer, Color } from 'three';
import { anyLook, readLook } from '../../../sdk/world/src/look';
import type { Now } from '../../../sdk/world/src/seen';
import { makeLight } from '../../../sdk/world/src/seen/light';
import { makePeople } from '../../../sdk/world/src/seen/people';
import { dolls } from '../src/dolls';

/** Somebody in a square of their own for each thing that they do. `?do=stand,run&cols=4&seed=3&size=0&from=20` */
const q = new URLSearchParams(location.search);
const num = (k: string, or: number) => (q.has(k) ? Number(q.get(k)) : or);
const canvas = document.querySelector('canvas')!;
const gl = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
gl.setPixelRatio(devicePixelRatio);
gl.setSize(innerWidth, innerHeight, false);
const light = makeLight(gl, 'noon', { dark: false, main: '#5b3df5', pop: '#ffb90f' }, { look: 'noon', clouds: 0.4, haze: 0.2, wind: 0.3 }, false);
const scene = new Scene();
scene.add(light.node);
scene.background = new Color(...light.color('sky'));
const cast = await dolls();
const what = (q.get('do') ?? 'stand').split(',');
const people = makePeople(light, what.length, null, cast);
scene.add(people.node);
const g = new PlaneGeometry(400, 400).rotateX(-Math.PI / 2);
const n = g.getAttribute('position').count;
g.setAttribute('color', new BufferAttribute(Uint8Array.from(Array.from({ length: n }, () => [214, 160, 104, 255]).flat()), 4, true));
g.setAttribute('more', new BufferAttribute(new Uint8Array(n * 4), 4, true));
scene.add(new Mesh(g as BufferGeometry, light.surface('body')));

type Way = (now: Now, t: number, body: ReturnType<typeof people.join>, dt: number) => void;
const ahead = (now: Now, v: number, dt: number) => ((now.at.z += v * dt), (now.speed = v));
const WAYS: Record<string, Way> = {
  stand: () => {},
  walk: (now, _t, _b, dt) => ((now.doing = 'walk'), ahead(now, 2.6, dt)),
  run: (now, _t, _b, dt) => ((now.doing = 'run'), ahead(now, 6.2, dt)),
  jump: (now, t, _b, dt) => {
    const u = t - 0.9;
    ahead(now, 6.2, dt);
    now.doing = u < 0 ? 'run' : 'jump';
    now.rise = u < 0 ? 0 : 8 - 20 * u;
    now.at.y = u < 0 ? 0 : Math.max(0, 8 * u - 10 * u * u);
  },
  fall: (now, t, _b, dt) => ((now.doing = 'fall'), (now.rise = -9), (now.at.y = 2), (now.floor = -4), ahead(now, 2, dt), void t),
  dive: (now, t, _b, dt) => ((now.doing = 'dive'), (now.at.y = 1), (now.rise = 1), ahead(now, 7.5, dt), void t),
  slide: (now, t, _b, dt) => ((now.doing = 'dive'), (now.at.y = 0), ahead(now, Math.max(0, 5 - t * 4), dt)),
  tumble: (now, _t, _b, dt) => ((now.doing = 'tumble'), ahead(now, 5, dt)),
  lie: (now, _t, _b, dt) => ((now.doing = 'tumble'), ahead(now, 0, dt)),
  getup: (now, t, _b, dt) => ((now.doing = t < 0.8 ? 'tumble' : 'stand'), ahead(now, 0, dt)),
  hang: (now) => ((now.doing = 'hang'), (now.at.y = 1), (now.floor = 0)),
};
for (const m of ['wave', 'cheer', 'dance', 'clap', 'point', 'laugh', 'cry', 'bow'] as const)
  WAYS[m] = (_n, t, body, dt) => {
    if (t < dt * 1.5) body.play(m);
  };
for (const m of ['happy', 'sad', 'wow', 'shout'] as const) WAYS[m] = (_n, _t, body) => body.mood(m);

const luck = (() => {
  let s = num('seed', 7) * 7919;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0), s / 4294967296);
})();
const all = what.map((w, k) => {
  const [is, at] = w.split('@');
  return { is, until: at ? Number(at) : num('t', 1.3), body: people.join(q.get('look') ? readLook(q.get('look')!) : anyLook(luck)), now: { at: new Vector3(k * 40, 0, 0), turn: 0, doing: 'stand', speed: 0, rise: 0, floor: 0 } as Now };
});
const cols = num('cols', Math.ceil(Math.sqrt((what.length * innerWidth) / innerHeight)));
const rows = Math.ceil(what.length / cols);
const [w, h] = [innerWidth / cols, innerHeight / rows];
gl.setScissorTest(true);
const eye = new PerspectiveCamera(170, 1);
const camera = new PerspectiveCamera(26, w / h, 0.05, 400);
const long = Math.max(...all.map((a) => a.until));
const dt = 1 / 60;
for (let t = 0; t <= long + dt; t += dt) {
  for (const a of all) {
    if (t > a.until + dt * 0.5) continue;
    WAYS[a.is](a.now, t, a.body, dt);
    a.body.show(a.now);
  }
  eye.position.set(all[0].now.at.x, 1, all[0].now.at.z + 2);
  people.update(t, dt, eye);
  all.forEach((a, k) => {
    if (Math.abs(t - a.until) > dt * 0.5) return;
    const tall = num('tall', 2.3),
      far = tall / 2 / Math.tan((camera.fov * Math.PI) / 360) / Math.min(1, camera.aspect),
      r = ((num('from', 28)) * Math.PI) / 180,
      mid = new Vector3(a.now.at.x, num('mid', 0.88) + a.now.at.y * 0.7, a.now.at.z);
    camera.position.set(mid.x + Math.sin(r) * far, mid.y + far * 0.12, mid.z + Math.cos(r) * far);
    camera.lookAt(mid);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    people.update(t, 1e-5, camera);
    if (q.has('size')) (people as unknown as { put(size: number): void }).put(num('size', 0));
    const [x, y] = [(k % cols) * w, Math.floor(k / cols) * h];
    gl.setViewport(x, innerHeight - y - h, w, h);
    gl.setScissor(x, innerHeight - y - h, w, h);
    for (const e of [0, 0.001]) {
      light.update(t + e, a.now.at, camera);
      gl.render(scene, camera);
    }
  });
}
Object.assign(window, { done: gl.info.render.triangles });
