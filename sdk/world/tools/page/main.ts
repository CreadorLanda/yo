import { BufferAttribute, BufferGeometry, Color, Frustum, Matrix4, Mesh, Object3D, PerspectiveCamera, Quaternion, Scene, Sphere, Vector3, WebGLRenderer } from 'three';
import type { Sky, SkyLook } from '../../src/format.ts';
import type { Piece } from '../../src/piece.ts';
import { PIECES } from '../../src/pieces/index.ts';
import { makeLight } from '../../src/seen/light.ts';
import { makePeople } from '../../src/seen/people.ts';
import { anyLook, readLook, writeLook, HAIRS, TOPS, BEARDS, BOTTOMS, BUILDS, EARRINGS, GLASSES, SHOES, WEARS, FACES, SKINS, PAIRS, type PersonLook } from '../../src/look.ts';
import type { Doing, Mood, Move, Now } from '../../src/seen.ts';
import { place } from './place.ts';
import { makeEffects } from '../../src/seen/effects.ts';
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
const inPlace = q.get('what') === 'place';
const light = makeLight(gl, inPlace ? 'noon' : sky.look, theme, sky, false);
if (!inPlace) scene.add(light.node);
if (!inPlace) scene.background = new Color(...light.color(has('dark') ? 'night' : 'sand'));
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
    const lowest = Math.min(...model.near.parts.map((p) => { p.shape.computeBoundingBox(); return p.shape.boundingBox!.min.y; }));
    if (lowest < -0.45) at.y = 0.2 - lowest;
    const m = new Matrix4().compose(at, new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (turn * Math.PI) / 180), new Vector3(1, 1, 1));
    const it = things.add(piece, { at: m, seed: ((k * 0.37) % 1) });
    const ground = floor(model.r * 2.6, has('dark') ? 'olive' : 'sand');
    ground.position.copy(at).setY(0);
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

/** Many people, each in a cell of their own. `pose` is told how long it has been, and does what is to be seen. */
function crowd(cells: { look: PersonLook; words: string; run: (now: Now, t: number, body: ReturnType<ReturnType<typeof makePeople>['join']>) => void; until?: number }[], { fov = 24, high = 0.86, tall = 2.0, from = 24, up = 0.18 } = {}) {
  const people = makePeople(light, cells.length);
  scene.add(people.node);
  const cols = num('cols', Math.ceil(Math.sqrt((cells.length * innerWidth) / innerHeight)));
  const rows = Math.ceil(cells.length / cols);
  const [w, h] = [innerWidth / cols, innerHeight / rows];
  gl.setScissorTest(true);
  const ground = floor(40, has('dark') ? 'olive' : q.get('floor') ?? 'sand');
  scene.add(ground);
  const all = cells.map((c, k) => ({ ...c, body: people.join(c.look), now: { at: new Vector3(k * 60, 0, 0), turn: 0, doing: 'stand', speed: 0, rise: 0, floor: 0 } as Now }));
  camera.fov = fov;
  camera.position.set(0, 2, 6);
  const longest = Math.max(...cells.map((c) => c.until ?? num('t', 1.2)));
  const done = new Set<number>();
  const draw = (k: number, t: number) => {
    const { now } = all[k];
    const wide = w / h;
    camera.aspect = wide;
    const size = now.size ?? 1;
    const dist = ((tall / 2) * size * num('zoom', 1)) / Math.tan((fov * Math.PI) / 360) / Math.min(1, wide * 1.3);
    const a = ((num('from', from) + now.turn * (has('follow') ? 1 : 0)) * Math.PI) / 180;
    const middle = new Vector3(now.at.x, (now.floor ?? 0) + high * size + (has('chase') ? now.at.y - (now.floor ?? 0) : 0), now.at.z);
    camera.position.set(middle.x + Math.sin(a) * dist, middle.y + dist * num('up', up), middle.z + Math.cos(a) * dist);
    camera.lookAt(middle);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    ground.position.set(now.at.x, 0, now.at.z);
    // Who is near is drawn whole, and in each picture it is somebody else.
    if (!has('far')) people.update(t, 1e-5, camera);
    // `--size 2`: as they are drawn from further away, 0 to 3, however near the picture is taken.
    if (has('size')) (people as unknown as { put(size: number): void }).put(num('size', 0));
    const [x, y] = [(k % cols) * w, Math.floor(k / cols) * h];
    gl.setViewport(x, innerHeight - y - h, w, h);
    gl.setScissor(x, innerHeight - y - h, w, h);
    light.update(t, now.at, camera);
    gl.render(scene, camera);
    light.update(t + 0.001, now.at, camera);
    gl.info.reset();
    gl.render(scene, camera);
    if (all[k].words) label(all[k].words, x + 6, y + 4);
  };
  const step = 1 / 60;
  let t = 0;
  // While they move nobody is near.
  const eye = new PerspectiveCamera(4, 1);
  for (; t < longest + step / 2; t += step) {
    all.forEach((c, k) => {
      if (done.has(k)) return;
      c.run(c.now, t, c.body);
      c.body.show(c.now);
    });
    eye.position.set(0, 1, 0);
    eye.fov = 170;
    people.update(t, step, eye);
    all.forEach((c, k) => {
      if (done.has(k) || t + step * 1.01 < (c.until ?? longest)) return;
      done.add(k);
      draw(k, t);
    });
  }
  return { people: cells.length, triangles: gl.info.render.triangles };
}

const which = q.get('which') ?? '';
const what = q.get('what') ?? 'sheet';
const all = Object.values(PIECES);
let answer: unknown;
if (what === 'sheet') answer = sheet(all.filter((p) => !which || p.group === which || which.split(',').includes(p.id)));
else if (what === 'one') answer = sheet(all.filter((p) => p.id === which), [30, 120, 210, 300]);
else if (what === 'looks') {
  const base = readLook(q.get('base') ?? '1.s2h3k0f0t0b0o1w0.6558E0.FEBF32');
  const lists = { hair: HAIRS, top: TOPS, bottom: BOTTOMS, shoes: SHOES, wear: WEARS, face: FACES, skin: SKINS } as const;
  const k = (which || 'hair') as keyof typeof lists;
  const near = { hair: { high: 1.33, tall: 0.95 }, wear: { high: 1.36, tall: 0.95 }, face: { high: 1.32, tall: 0.62, from: 8, up: 0.04 }, skin: { high: 1.32, tall: 0.7, from: 14 }, top: { high: 0.8, tall: 1.0 }, bottom: { high: 0.42, tall: 1.0 }, shoes: { high: 0.12, tall: 0.5, up: 0.4 } }[k];
  const only = q.get('only')?.split(',').map(Number);
  const cells = lists[k]
    .map((n, i) => ({ n, i }))
    .filter(({ i }) => !only || only.includes(i))
    .map(({ n, i }) => {
      const [main, other] = PAIRS[i % PAIRS.length];
      const look = { ...base, ...(k === 'hair' || k === 'face' ? { skin: [2, 1, 3, 0, 4, 2, 5, 1][i % 8] } : {}), ...(has('mixed') ? { hairColor: i % 8 } : {}), ...(k === 'hair' ? {} : { main, other }), [k]: i } as PersonLook;
      return { look, words: `${i} ${typeof n === 'string' ? n : n.en}`, run: (_: Now, t: number, b: { mood(m: Mood): void }) => { if (t < 0.02 && has('mood')) b.mood(q.get('mood') as Mood); } };
    });
  answer = crowd(cells, near);
} else if (what === 'pairs') {
  // Two lists together, one down and one across: `pairs top,bottom`, `pairs hair,wear`. `--a 2,5` and `--b 0,3` choose out of them.
  const lists = { hair: HAIRS, top: TOPS, bottom: BOTTOMS, shoes: SHOES, wear: WEARS, face: FACES, glasses: GLASSES, beard: BEARDS, earrings: EARRINGS, build: BUILDS, skin: SKINS } as const;
  const [a, b] = (which || 'top,bottom').split(',') as (keyof typeof lists)[];
  const some = (k: keyof typeof lists, given: string | null) => given?.split(',').map(Number) ?? lists[k].map((_, i) => i);
  const base = readLook(q.get('base') ?? '1.s3h1k0f0t0b0o1w0n10.D9553F.F6D56B');
  const cells = some(a, q.get('a')).flatMap((i) => some(b, q.get('b')).map((j) => ({ look: { ...base, [a]: i, [b]: j } as PersonLook, words: has('nowords') ? '' : `${i} ${j}`, run: () => {} })));
  answer = crowd(cells, { high: num('high', 0.6), tall: num('tall', 1.1), up: num('up', 0.12), from: num('from', 24) });
} else if (what === 'random') {
  let n = num('seed', 7);
  const next = () => ((n = (n * 16807) % 2147483647) / 2147483647);
  answer = crowd(Array.from({ length: num('many', 18) }, () => anyLook(next)).map((look) => ({ look, words: has('nowords') ? '' : writeLook(look), run: () => {} })));
} else if (what === 'strip') {
  // One movement, from left to right: `which` is a way of being or a move, and `every` how long there is between two pictures.
  const many = num('many', 10);
  const every = num('every', 0.07);
  const start = num('start', 0.9);
  const look = readLook(q.get('base') ?? '1.s2h7k0f0t0b0o1w0.6558E0.FEBF32');
  const speeds: Record<string, number> = { walk: 2.6, run: 6.2, stand: 0 };
  const run = (now: Now, t: number, b: Parameters<Parameters<typeof crowd>[0][number]['run']>[2]) => {
    const dt = 1 / 60;
    const go = (v: number, turn = now.turn) => {
      now.turn = turn;
      now.speed = v;
      now.doing = v > 4 ? 'run' : v > 0.1 ? 'walk' : 'stand';
      now.at.x += Math.sin((turn * Math.PI) / 180) * v * dt;
      now.at.z += Math.cos((turn * Math.PI) / 180) * v * dt;
    };
    if (which in speeds) go(speeds[which] * Math.min(1, t * 6));
    else if (which === 'circle') go(5.6 * Math.min(1, t * 5), t * num('spin', 170));
    else if (which === 'startstop') go(t < 0.5 ? 0 : t < 1.5 ? Math.min(6.2, (t - 0.5) * 40) : Math.max(0, 6.2 - (t - 1.5) * 45));
    else if (which === 'turn') go(0, Math.min(180, Math.max(0, t - 0.5) * 260));
    else if (which === 'tired') go(t < 9 ? 6.2 : 0);
    else if (which === 'jump' || which === 'fall') {
      const t0 = 0.6;
      const v0 = 8.2;
      const g = 21;
      const u = t - t0;
      const v = q.has('still') ? 0 : 5;
      const h = u > 0 ? v0 * u - (g * u * u) / 2 : 0;
      if (u > 0 && h > 0) {
        go(v);
        now.at.y = h;
        now.rise = v0 - g * u;
        now.doing = now.rise > 0 ? 'jump' : 'fall';
      } else {
        if (now.at.y > 0) b.land(1.6);
        now.at.y = 0;
        now.rise = 0;
        go(v);
      }
    } else if (['swim', 'climb', 'sit', 'ride', 'out', 'hang'].includes(which)) {
      go(which === 'swim' ? num('v', 1.8) : 0);
      now.doing = which as Doing;
      if (which === 'climb') now.at.y += 1.3 * dt;
      if (which === 'sit' || which === 'ride') now.at.y = 0.42;
      if (which === 'swim') now.floor = null;
    } else if (which === 'holdfront' || which === 'holdhigh') {
      go(num('v', 0));
      now.holds = which === 'holdfront' ? 'front' : 'high';
    } else {
      go(num('v', 0));
      if (Math.abs(t - 0.5) < 0.009) b.play(which as Move);
    }
  };
  answer = crowd(Array.from({ length: many }, (_, k) => ({ look, words: k ? '' : which, run, until: start + k * every })), { from: num('from', 68), tall: num('tall', 2.2), high: num('high', 0.88), up: num('up', 0.1) });
}
if (what === 'fx') {
  const kinds = ['dust', 'splash', 'sparkle', 'confetti', 'smoke', 'leaves', 'ring', 'hit', 'petals', 'bubbles'] as const;
  const list = which ? kinds.filter((k) => which.split(',').includes(k)) : kinds;
  const times = (q.get('times') ?? '0.08,0.2,0.4,0.8,1.4').split(',').map(Number);
  const [w, h] = [innerWidth / times.length, innerHeight / list.length];
  const ground = floor(30, 'sand');
  scene.add(ground);
  gl.setScissorTest(true);
  list.forEach((k, j) => {
    const fx = makeEffects(light);
    scene.add(fx.node);
    fx.update(10, 0.016, camera);
    fx.puff(k, new Vector3(0, k === 'confetti' || k === 'petals' || k === 'leaves' ? 0.6 : 0.1, 0));
    times.forEach((t, i) => {
      camera.aspect = w / h;
      camera.fov = 30;
      camera.position.set(0, 1.9, num('back', 6));
      camera.lookAt(0, num('mid', 0.9), 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      light.update(10 + t, new Vector3(), camera);
      fx.update(10 + t, 0.016, camera);
      gl.setViewport(i * w, innerHeight - (j + 1) * h, w, h);
      gl.setScissor(i * w, innerHeight - (j + 1) * h, w, h);
      gl.render(scene, camera);
    });
    label(k, 6, j * h + 4);
    fx.drop();
  });
  if (q.has('trail')) {
    // The last row is a ball with a trail, and words that go up.
    const fx = makeEffects(light);
    scene.add(fx.node);
    const o = new Object3D();
    scene.add(o);
    fx.trail(o, { color: 'sun', wide: 0.3, lasts: 0.6 });
    camera.aspect = innerWidth / innerHeight;
    camera.position.set(0, 2, 7);
    camera.lookAt(0, 1.4, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    for (let k = 0; k <= 60; k++) {
      const t = 20 + k / 60;
      o.position.set(-2.6 + k * 0.085, 1.3 + Math.sin(k * 0.09) * 0.9, 0);
      o.updateMatrixWorld(true);
      if (k === 20) fx.words('+1', new Vector3(1.9, 1, 0), { color: 'sun' });
      if (k === 34) fx.words('Boa, mano', new Vector3(-1.6, 1.2, 0), { color: 'coral', big: 1.2 });
      light.update(t, new Vector3(), camera);
      fx.update(t, 1 / 60, camera);
    }
    gl.setScissorTest(false);
    gl.setViewport(0, 0, innerWidth, innerHeight);
    gl.render(scene, camera);
  }
  answer = 'ok';
} else if (what === 'place') {
  const json = await (await fetch(`${which || 'largo'}.world.json`)).json();
  const over: Partial<Sky> = {};
  for (const k of ['clouds', 'haze', 'wind'] as const) if (q.has(k)) over[k] = num(k, 0);
  if (q.has('look')) over.look = q.get('look') as SkyLook;
  const many = num('people', 0);
  const from = performance.now();
  const w = place(gl, scene, json, theme, over, many);
  const made = Math.round(performance.now() - from);
  if (q.has('detail')) for (const p of [w.light, w.things, w.ground, w.air, w.crowd]) p?.detail(num('detail', 3) as 0);
  // `eye` and `to` are x,y,z; a y that begins with + is over the ground.
  const spot = (v: string | null, or: Vector3) => {
    if (!v) return or;
    const [x, y, z] = v.split(',');
    return new Vector3(Number(x), y.startsWith('p') ? w.high(Number(x), Number(z)) + Number(y.slice(1)) : Number(y), Number(z));
  };
  const start = json.starts[0];
  const [sx, sy, sz] = start.at;
  const a = (start.turn * Math.PI) / 180;
  const me = spot(q.get('me'), new Vector3(sx, sy, sz));
  w.bodies.forEach((b, k) => {
    const r = k ? 1.3 + k * 0.55 : 0;
    b.now.at.set(me.x + Math.sin(k * 2.4) * r, 0, me.z + Math.cos(k * 2.4) * r - (k ? 2 : 0));
    b.now.at.y = q.has('me') && q.get('me')!.split(',')[1][0] !== 'p' ? me.y : w.high(b.now.at.x, b.now.at.z);
    b.now.turn = k ? (k * 97) % 360 : num('turn', start.turn);
    if (k === 1) b.body.play('wave');
    if (k === 2) b.body.play('dance');
    if (k === 3) b.body.play('cheer');
  });
  // `--on bench:left,bench:right` puts the first people where a piece has a place for them, `--doing` says what they do there.
  let looked: Vector3 | null = null;
  (q.get('on') ?? '').split(',').filter(Boolean).forEach((on, k) => {
    const [piece, at] = on.split(':');
    const it = w.placed.find((p) => p.piece === piece);
    const s = it?.spots?.[at];
    const b = w.bodies[k];
    if (!it || !s || !b) return;
    const [p, r, v] = [new Vector3(), new Quaternion(), new Vector3()];
    it.at.decompose(p, r, v);
    const ahead = new Vector3(Math.sin(((s.turn ?? 0) * Math.PI) / 180), 0, Math.cos(((s.turn ?? 0) * Math.PI) / 180)).applyQuaternion(r);
    b.now.at.set(...s.at).applyMatrix4(it.at);
    b.now.turn = (Math.atan2(ahead.x, ahead.z) * 180) / Math.PI;
    b.now.doing = (q.get('doing') ?? 'sit') as Now['doing'];
    b.body.play(null);
    looked ??= b.now.at.clone();
  });
  if (looked && !q.has('me')) me.copy(looked);
  if (q.get('doing') === 'swim') w.bodies.forEach((b) => Object.assign(b.now, { doing: 'swim', speed: 2, at: b.now.at.setY(-1.12) }));
  const eye = spot(q.get('eye'), new Vector3(me.x - Math.sin(a) * 6.4, me.y + 2.9, me.z - Math.cos(a) * 6.4));
  const to = spot(q.get('to'), new Vector3(me.x + Math.sin(a) * 3, me.y + 1.45, me.z + Math.cos(a) * 3));
  camera.fov = num('fov', 55);
  camera.aspect = innerWidth / innerHeight;
  camera.near = 0.1;
  camera.far = 1200;
  camera.position.copy(eye);
  camera.lookAt(to);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  gl.setViewport(0, 0, innerWidth, innerHeight);
  gl.setScissorTest(false);
  const t0 = num('t', 4);
  const around = q.has('eye') && !q.has('me') ? to.clone() : me.clone();
  for (let k = 0; k < 40; k++) w.crowd.update(t0 - (40 - k) / 30, 1 / 30, camera), w.bodies.forEach((b) => b.body.show(b.now));
  if (what === 'place') for (let k = 0; k < num('pictures', 3); k++) {
    w.update(t0 + k / 60, 1 / 60, around, camera);
    gl.info.reset();
    gl.render(scene, camera);
  }
  // As many pictures as it takes to know how long one takes.
  let ms = 0;
  if (has('time')) {
    const g = gl.getContext();
    const px = new Uint8Array(4);
    const b = performance.now();
    for (let k = 0; k < 10; k++) {
      w.update(t0 + 0.05 + k / 60, 1 / 60, around, camera);
      gl.render(scene, camera);
      g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px);
    }
    ms = Math.round((performance.now() - b) / 10);
  }
  w.update(t0 + 0.3, 1 / 60, around, camera);
  gl.info.reset();
  gl.render(scene, camera);
  // What each part of the picture costs: the picture again, without it.
  let cost: Record<string, [number, number]> | undefined;
  let most: string[] | undefined;
  if (has('cost')) {
    const all = [gl.info.render.calls, gl.info.render.triangles];
    cost = {};
    for (const [name, p] of Object.entries({ things: w.things, ground: w.ground, air: w.air, people: w.crowd })) {
      if (!p) continue;
      p.node.visible = false;
      gl.info.reset();
      gl.render(scene, camera);
      cost[name] = [all[0] - gl.info.render.calls, all[1] - gl.info.render.triangles];
      p.node.visible = true;
    }
    const seen = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const by: Record<string, [many: number, level: number, triangles: number]> = {};
    for (const c of w.things.cost((at, r) => seen.intersectsSphere(new Sphere(at, r)))) {
      const it = (by[`${c.piece}:${c.level}`] ??= [0, c.level, 0]);
      it[0]++;
      it[2] += c.triangles;
    }
    most = Object.entries(by).sort((a, b) => b[1][2] - a[1][2]).slice(0, 22).map(([k, v]) => `${k} x${v[0]} ${v[2]}`);
    const auto = gl.shadowMap.autoUpdate;
    gl.shadowMap.autoUpdate = false;
    gl.info.reset();
    gl.render(scene, camera);
    cost.shadows = [all[0] - gl.info.render.calls, all[1] - gl.info.render.triangles];
    gl.shadowMap.autoUpdate = auto;
    gl.info.reset();
    gl.render(scene, camera);
  }
  answer = { made, cost, most, calls: gl.info.render.calls, triangles: gl.info.render.triangles, ...(ms ? { ms } : {}), programs: gl.info.programs?.length, geometries: gl.info.memory.geometries, textures: gl.info.memory.textures };
}
Object.assign(globalThis, { done: answer ?? 'ok' });
