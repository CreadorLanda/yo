import { Box3, DirectionalLight, Matrix4, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import type { SkyLook } from '../../../world/src/format.ts';
import { SKIES } from '../../../world/src/format.ts';
import type { Piece } from '../../../world/src/piece.ts';
import type { Placed, Theme } from '../../../world/src/seen.ts';
import { makeLight, makeThings } from '../../../world/src/seen/index.ts';
import { Doc } from '../../src/world/doc.ts';
import { store } from '../store.ts';
import { World3 } from './scene.ts';
import { now } from './work.ts';

/**
 * The picture of each piece, drawn by the kit itself. They are drawn a few at a time while nothing else is going on, those
 * that are being looked at first, and kept in the browser: the next time all of them are there from the beginning.
 */
declare const KIT: string;
const SIZE = 148;
export const pictures = store<{ n: number }>({ n: 0 });
const there = new Map<string, string>();
const wanted: { key: string; piece: Piece; color?: string }[] = [];
const asked = new Set<string>();
const keyOf = (piece: Piece, color?: string) => `${piece.id}${color ? ` ${color}` : ''}`;

export function pictureOf(piece: Piece, color?: string): string | null {
  const key = keyOf(piece, color);
  const it = there.get(key);
  if (it) return it;
  if (!asked.has(key)) {
    asked.add(key);
    wanted.unshift({ key, piece, color });
    void work();
  }
  return null;
}
/** All of them, so that whoever opens another group finds them made. */
export function wantAll(pieces: Iterable<Piece>): void {
  for (const piece of pieces) {
    const key = keyOf(piece);
    if (there.has(key) || asked.has(key)) continue;
    asked.add(key);
    wanted.push({ key, piece });
  }
  void work();
}

const box = (): Promise<IDBDatabase | null> =>
  new Promise((done) => {
    const open = indexedDB.open('zwo-pieces', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('pictures');
    open.onsuccess = () => done(open.result);
    open.onerror = () => done(null);
  });
let kept: Promise<IDBDatabase | null> | null = null;
/** Every picture of this version of the kit that was made before. */
async function begin(): Promise<IDBDatabase | null> {
  const db = await box();
  if (!db) return null;
  await new Promise<void>((done) => {
    const all = db.transaction('pictures', 'readonly').objectStore('pictures').openCursor();
    all.onerror = () => done();
    all.onsuccess = () => {
      const at = all.result;
      if (!at) return done();
      const [kit, key] = String(at.key).split('|');
      if (kit === KIT) there.set(key, URL.createObjectURL(at.value as Blob));
      at.continue();
    };
  });
  pictures.set({ n: there.size });
  return db;
}

let going = false;
const idle = () => new Promise<void>((r) => ('requestIdleCallback' in window ? requestIdleCallback(() => r(), { timeout: 300 }) : setTimeout(r, 30)));
async function work(): Promise<void> {
  if (going) return;
  going = true;
  const db = await (kept ??= begin());
  const canvas = document.createElement('canvas');
  let easel: Easel | null = null;
  while (wanted.length) {
    const { key, piece, color } = wanted.shift()!;
    if (there.has(key) || piece.model) continue;
    await idle();
    easel ??= new Easel(canvas);
    easel.draw(piece, color);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.9));
    if (!blob) continue;
    there.set(key, URL.createObjectURL(blob));
    if (db) db.transaction('pictures', 'readwrite').objectStore('pictures').put(blob, `${KIT}|${key}`);
    pictures.set({ n: there.size });
  }
  easel?.close();
  going = false;
}

const THEME: Theme = { dark: false, main: '#5B3DF5', pop: '#FFB90F' };
/** A table with a light over it, where one piece is put after the other. */
class Easel {
  private readonly gl: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(24, 1, 0.1, 400);
  private readonly light;
  private readonly things;
  constructor(canvas: HTMLCanvasElement) {
    this.gl = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.gl.setClearColor(0, 0);
    this.gl.setPixelRatio(1);
    this.gl.setSize(SIZE, SIZE, false);
    this.light = makeLight(this.gl, 'noon', THEME, { look: 'noon', clouds: 0, haze: 0, wind: 0 }, true);
    this.things = makeThings(this.light);
    // It throws no shadow on nothing.
    this.light.node.traverse((o) => o instanceof DirectionalLight && (o.castShadow = false));
    this.scene.add(this.light.node, this.things.node);
  }
  draw(piece: Piece, color?: string) {
    const it: Placed = this.things.add(piece, { at: new Matrix4(), color, seed: 0.5, moves: true });
    const b = new Box3();
    for (const p of it.made.parts) {
      p.shape.computeBoundingBox();
      b.union(p.shape.boundingBox!);
    }
    const [middle, size] = [b.getCenter(new Vector3()), b.getSize(new Vector3())];
    // What is flat is seen from higher up, and what is tall from the front.
    const flat = Math.min(1, size.y / Math.max(size.x, size.z));
    const [yaw, pitch] = [size.x > size.z * 3 ? 0.42 : 0.62, 0.72 - 0.42 * flat];
    const way = new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    const { camera } = this;
    camera.position.copy(middle).addScaledVector(way, 10);
    camera.lookAt(middle);
    camera.updateMatrixWorld();
    // As large as it can be: each corner says how far away the camera has to be for it to be in the picture.
    const half = Math.tan((camera.fov * Math.PI) / 360) * 0.93;
    let far = 0;
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
      const p = new Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse);
      far = Math.max(far, 10 + p.z + Math.max(Math.abs(p.x), Math.abs(p.y)) / half);
    }
    camera.position.copy(middle).addScaledVector(way, far);
    camera.updateMatrixWorld();
    this.light.update(1, middle, camera);
    this.things.update(1, camera);
    this.gl.render(this.scene, camera);
    it.drop();
  }
  close() {
    this.things.drop();
    this.light.drop();
    this.gl.dispose();
    this.gl.forceContextLoss();
  }
}

// ---- this world in every light

const [WIDE, HIGH] = [264, 150];
/** So many things are enough to know the place. */
const ENOUGH = 700;
export const lights = store<{ key: string; all: Partial<Record<SkyLook, string>> }>({ key: '', all: {} });
let turn = 0;
/** Draws the world as it is seen now, once in each light. Asked for again, it begins again. */
export async function drawLights(theme: Theme): Promise<void> {
  const mine = ++turn;
  const { doc, shapes, view } = now();
  const key = `${doc.version} ${view.eye.keep().join()}`;
  if (lights.get().key === key) return;
  const eye = view.eye.at;
  const copy = new Doc(doc.text);
  const far = copy.things.map((t) => ({ id: t.id, far: Math.hypot(t.at[0] - eye.x, t.at[1] - eye.y, t.at[2] - eye.z) })).sort((a, b) => a.far - b.far);
  copy.remove(far.slice(ENOUGH).map((t) => t.id));
  const canvas = document.createElement('canvas');
  let small: World3 | null = null;
  const all: Partial<Record<SkyLook, string>> = {};
  try {
    for (const look of SKIES) {
      await idle();
      if (mine !== turn) return;
      copy.set({ sky: { ...doc.sky, look } });
      small ??= new World3(canvas, copy, shapes, theme, () => true);
      small.size(WIDE, HIGH);
      small.eye.from(eye, view.eye.focus);
      small.draw(16);
      small.draw(16);
      all[look] = small.shot();
      lights.set({ key: '', all: { ...lights.get().all, ...all } });
    }
    lights.set({ key });
  } finally {
    small?.close();
    small?.gl.forceContextLoss();
  }
}
