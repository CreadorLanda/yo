import type { V3 } from '../../../world/src/piece.ts';
import { cut, group, lock, paste, readCut, type Cut } from '../../src/world/things.ts';
import { START } from '../../src/world/doc.ts';
import { now, work } from './work.ts';

/** What the keys and the buttons do to what is chosen. */
let copied: Cut | null = null;
/** Each copy goes a little further than the one before. */
let times = 0;

export function removeChosen(): void {
  const { doc } = now();
  doc.remove(doc.chosen);
}
export function copyChosen(): void {
  const { doc, view, shapes } = now();
  if (!doc.chosen.size) return;
  const r = view.round(doc.chosen)?.r ?? 1;
  // Beside it, to the right of whoever looks, on the nearest of the four sides of the world.
  const a = (Math.round((view.eye.ahead - 180) / 90) * Math.PI) / 2;
  const by = Math.max(1, Math.round(Math.min(12, r * 1.5) * 2) / 2);
  const at: V3 = [Math.round(Math.cos(a)) * by, 0, -Math.round(Math.sin(a)) * by];
  paste(doc, cut(doc, doc.chosen), at, shapes.pieces);
}
export function take(): void {
  const { doc } = now();
  if (!doc.chosen.size) return;
  copied = cut(doc, doc.chosen);
  times = 0;
  // Another world, in another window, can have it too.
  void navigator.clipboard?.writeText(JSON.stringify(copied)).catch(() => {});
}
export async function give(): Promise<void> {
  const text = await navigator.clipboard?.readText().catch(() => '');
  const from = (text && readCut(text)) || copied;
  if (!from?.things.length && !from?.starts?.length) return;
  const { doc, shapes, view, space } = now();
  times++;
  // In the middle of what is seen now, when what was copied is somewhere else.
  const first = from.things[0]?.at ?? from.starts![0].at;
  const here = view.spot(...first);
  const c = view.canvas;
  let by: V3 = [times, 0, times];
  if (!here.front || here.x < 0 || here.y < 0 || here.x > c.clientWidth || here.y > c.clientHeight) {
    const { from: eye, way } = view.ray(c.clientWidth / 2, c.clientHeight / 2);
    const hit = space.along(eye.toArray(), way.toArray(), 300);
    if (hit) by = [hit.at[0] - first[0], hit.at[1] - first[1], hit.at[2] - first[2]];
  }
  paste(doc, from, by, shapes.pieces);
}
export function chooseAll(): void {
  const { doc } = now();
  const all = doc.things.filter((t) => !t.locked).map((t) => t.id);
  // As in a box: where people begin is only meant when there is nothing else.
  doc.choose(all.length ? all : doc.starts.map((_, i) => START + i));
}
export const groupChosen = (): void => void group(now().doc, now().doc.chosen);
export function lockChosen(): void {
  const { doc } = now();
  if (lock(doc, doc.chosen)) doc.choose([]);
}
/** From one thing to the next, in the order of the file, for whoever has only the keyboard. */
export function step(by: 1 | -1): void {
  const { doc, view } = now();
  const all = [...doc.things.map((t) => t.id), ...doc.starts.map((_, i) => START + i)];
  if (!all.length) return;
  const at = all.indexOf([...doc.chosen][0] ?? '');
  const id = all[(at + by + all.length) % all.length];
  doc.choose([id]);
  const it = view.round([id]);
  if (it) view.eye.look(it.middle, Math.max(4, it.r * 2.2));
}
export function goTo(ids: Iterable<string>): void {
  const it = now().view.round(ids);
  if (it) now().view.eye.look(it.middle, Math.max(2.4, it.r * 1.5));
}
export function seeAll(): void {
  const { middle, r } = now().view.whole();
  now().view.eye.look(middle, r, { pitch: 34 });
}
export const flipClock = (): void =>
  work.set(({ runs }) => {
    const { view } = now();
    view.runs = !runs;
    if (runs) view.clock = 0;
    return { runs: !runs };
  });
