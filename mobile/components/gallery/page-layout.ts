import { SCENE } from '@/components/gallery/scene-shape';
import type { Part } from '@/components/motion/zoom';

/** From here on the picture stands beside the words instead of over them. */
export const BESIDE = 760;
/** What has to be seen of a page without moving it: the name, whose it is, a line and the button. */
const FIRST = 318;
/** How far the words come up over the foot of the picture. */
const OVER = 58;
const EDGE = 40;

/**
 * Where things are on the page of a creation, before anything is measured, so
 * that nothing on it jumps: `part` is its picture, the same shape as on a tile,
 * and `words` where what is written begins. Pure.
 */
export function layoutOf({ W, H, fontScale, top }: { W: number; H: number; fontScale: number; top: number }): { part: Part; words: number; beside: boolean; column: Part } {
  if (W >= BESIDE) {
    const h = Math.min(H - top - EDGE * 2, 700);
    const w = Math.min(W * 0.42, h / SCENE);
    const whole = Math.min(W - EDGE * 2, 1060);
    const x = (W - whole) / 2;
    return { part: { x, y: top + EDGE, w, h: w * SCENE }, words: top + EDGE, beside: true, column: { x: x + w + EDGE, y: 0, w: whole - w - EDGE, h: H } };
  }
  const h = W * SCENE;
  const words = Math.round(Math.max(top + 120, Math.min(h - OVER, H - FIRST * Math.min(1.45, Math.max(1, fontScale)))));
  return { part: { x: 0, y: 0, w: W, h }, words, beside: false, column: { x: 0, y: words, w: W, h: H - words } };
}
