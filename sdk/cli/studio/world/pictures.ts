import type { SkyLook } from '../../../world/src/format.ts';
import { SKIES } from '../../../world/src/format.ts';
import type { Piece } from '../../../world/src/piece.ts';
import type { Theme } from '../../../world/src/seen.ts';
import { Doc } from '../../src/world/doc.ts';
import { store } from '../store.ts';
import { Easel } from './easel.ts';
import SHEET from './pieces.json';
import { World3 } from './scene.ts';
import { now } from './work.ts';

/**
 * The picture of each piece, drawn by the kit itself. Those of the kit come all in one, which `node studio/world/pieces.mjs`
 * draws, so that the shelf is full from the first moment. One that is not in it is drawn here, while nothing else is going on.
 */
export const pictures = store<{ n: number }>({ n: 0 });
const there = new Map<string, string>();
const wanted: Piece[] = [];
const asked = new Set<string>();

/** How a picture is shown: a place in the one with all of them, or one of its own. */
export function pictureOf(piece: Piece): React.CSSProperties | null {
  const at = SHEET.pieces.indexOf(piece.id);
  if (at >= 0) {
    const rows = Math.ceil(SHEET.pieces.length / SHEET.across);
    const [i, j] = [at % SHEET.across, Math.floor(at / SHEET.across)];
    return { backgroundImage: 'url(/pieces.webp)', backgroundSize: `${SHEET.across * 100}% ${rows * 100}%`, backgroundPosition: `${(i / (SHEET.across - 1)) * 100}% ${(j / Math.max(1, rows - 1)) * 100}%` };
  }
  const own = there.get(piece.id);
  if (own) return { backgroundImage: `url(${own})`, backgroundSize: 'cover' };
  if (!asked.has(piece.id)) {
    asked.add(piece.id);
    wanted.push(piece);
    void work();
  }
  return null;
}

let going = false;
const idle = () => new Promise<void>((r) => ('requestIdleCallback' in window ? requestIdleCallback(() => r(), { timeout: 300 }) : setTimeout(r, 30)));
async function work(): Promise<void> {
  if (going) return;
  going = true;
  const canvas = document.createElement('canvas');
  let easel: Easel | null = null;
  while (wanted.length) {
    const piece = wanted.shift()!;
    if (piece.model) continue;
    await idle();
    easel ??= new Easel(canvas);
    easel.draw(piece);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.9));
    if (!blob) continue;
    there.set(piece.id, URL.createObjectURL(blob));
    pictures.set({ n: there.size });
  }
  easel?.close();
  going = false;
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
