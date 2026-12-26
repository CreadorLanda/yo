import { BufferAttribute, BufferGeometry, Color, Matrix4, Mesh, PerspectiveCamera, Quaternion, Scene, Vector3, WebGLRenderer } from 'three';
import type { Sky, SkyLook } from '../../src/format.ts';
import type { Piece } from '../../src/piece.ts';
import { PIECES } from '../../src/pieces/index.ts';
import { makeLight } from '../../src/seen/light.ts';
import { makeThings } from '../../src/seen/things.ts';

const q = new URLSearchParams(location.search);
const canvas = document.querySelector('canvas')!;
const words = document.getElementById('words')!;
const has = (k: string) => q.has(k);
const num = (k: string, or: number) => (q.has(k) ? Number(q.get(k)) : or);

const gl = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
gl.setPixelRatio(devicePixelRatio);
gl.setSize(innerWidth, innerHeight, false);
canvas.style.width = '100%';
canvas.style.height = '100%';
gl.info.autoReset = false;

const theme = { dark: has('dark'), main: `#${q.get('main') ?? '7C5CFC'}`, pop: `#${q.get('pop') ?? 'FFB90F'}` };
const sky: Sky = { look: (q.get('look') ?? 'theme') as SkyLook, clouds: num('clouds', 0.4), haze: num('haze', 0.3), wind: num('wind', 0.35) };
const scene = new Scene();
const light = makeLight(gl, sky.look, theme, sky, false);
scene.add(light.node);
scene.background = new Color(...light.color(has('dark') ? 'night' : 'sand'));
const camera = new PerspectiveCamera(32, 1, 0.05, 900);

function label(text: string, x: number, y: number) {
  const b = document.createElement('b');
  b.textContent = text;
  b.style.left = `${x}px`;
  b.style.top = `${y}px`;
  words.append(b);
}

/** A round piece of ground for a thing to stand on. */
function floor(r: number, color: string): Mesh {
  const n = 40;
  const p = [0, 0, 0];
  const c = new Color(...light.color(color));
  const i: number[] = [];
  for (let k = 0; k < n; k++) {
    p.push(Math.sin((k / n) * 6.2832) * r, 0, Math.cos((k / n) * 6.2832) * r);
    i.push(0, 1 + k, 1 + ((k + 1) % n));
  }
  c.convertLinearToSRGB();
  const g = new BufferGeometry();
  const m = p.length / 3;
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(Array.from({ length: m }, () => [0, 1, 0]).flat()), 3));
  g.setAttribute('color', new BufferAttribute(Uint8Array.from(Array.from({ length: m }, () => [c.r * 255, c.g * 255, c.b * 255, 255]).flat()), 4, true));
  g.setAttribute('more', new BufferAttribute(new Uint8Array(m * 4), 4, true));
  g.setIndex(i);
  return new Mesh(g, light.surface('body'));
}

function sheet(pieces: Piece[], angles = [32]) {
  const things = makeThings(light);
  scene.add(things.node);
  const cells: { piece: Piece; far: boolean; at: Vector3; turn: number }[] = [];
  for (const piece of pieces) for (const turn of angles) cells.push({ piece, far: false, at: new Vector3(cells.length * 120, 0, 0), turn });
  const cols = num('cols', Math.ceil(Math.sqrt((cells.length * innerWidth) / innerHeight)));
  const rows = Math.ceil(cells.length / cols);
  const [w, h] = [innerWidth / cols, innerHeight / rows];
  const report: Record<string, unknown> = {};
  const t = num('t', 3);
  gl.setScissorTest(true);
  const from = performance.now();
  cells.forEach(({ piece, at, turn }, k) => {
    const model = things.model(piece);
    const m = new Matrix4().compose(at, new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (turn * Math.PI) / 180), new Vector3(1, 1, 1));
    const it = things.add(piece, { at: m, seed: ((k * 0.37) % 1) });
    const ground = floor(model.r * 2.6, has('dark') ? 'olive' : 'sand');
    ground.position.copy(at);
    if (!has('nofloor')) scene.add(ground);
    const middle = model.middle.clone().applyMatrix4(m);
    const wide = w / h;
    camera.aspect = wide;
    const dist = (model.r * num('zoom', 1.05)) / Math.sin((camera.fov * Math.PI) / 360) / Math.min(1, wide);
    camera.position.set(middle.x + dist * 0.28, middle.y + dist * num('up', 0.34), middle.z + dist * 0.9);
    camera.lookAt(middle.x, middle.y, middle.z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const [x, y] = [(k % cols) * w, Math.floor(k / cols) * h];
    gl.setViewport(x, innerHeight - y - h, w, h);
    gl.setScissor(x, innerHeight - y - h, w, h);
    things.update(t, camera);
    light.moved();
    // The first picture makes the shadows, and the second one has them.
    light.update(t + k, middle, camera);
    gl.render(scene, camera);
    light.update(t + k + 0.001, middle, camera);
    gl.info.reset();
    gl.render(scene, camera);
    const tri = (d: 0 | 1) => piece.make({}, d).parts.reduce((n, p) => n + p.shape.getIndex()!.count / 3, 0);
    const [near, far] = [tri(1), tri(0)];
    report[piece.id] = [near, far];
    if (k % angles.length === 0) label(`${piece.id}\n${near} / ${far}`, x + 6, y + 4);
    it.drop();
    scene.remove(ground);
  });
  return { ms: Math.round(performance.now() - from), pieces: report };
}

const which = q.get('which') ?? '';
const what = q.get('what') ?? 'sheet';
const all = Object.values(PIECES);
let answer: unknown;
if (what === 'sheet') answer = sheet(all.filter((p) => !which || p.group === which || which.split(',').includes(p.id)));
else if (what === 'one') answer = sheet(all.filter((p) => p.id === which), [30, 120, 210, 300]);
Object.assign(globalThis, { done: answer ?? 'ok' });
