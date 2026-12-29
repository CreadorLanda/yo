/**
 * The page as somebody holds it. The app stands, and a web view in it with it, so a game that is played lying down turns
 * the whole of its page: what was the top of the phone is then on the left. Everything that asks how large the page is, or
 * where a finger or a box is on it, asks here and not the window, which goes on standing.
 */
type Sides = { top: number; right: number; bottom: number; left: number };
export type Box = Sides & { width: number; height: number };

let turned = false;

/** Whether there is anything to turn: a window that is already wide is as it should be. */
export const stands = () => innerHeight > innerWidth;
export const isTurned = () => turned;
export const wide = () => (turned ? innerHeight : innerWidth);
export const high = () => (turned ? innerWidth : innerHeight);
/** Where a finger is. */
export const on = (e: { clientX: number; clientY: number }) => (turned ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY });
/** Where something is. */
export function boxOf(it: Element): Box {
  const b = it.getBoundingClientRect();
  if (!turned) return b;
  return { left: b.top, right: b.bottom, top: innerWidth - b.right, bottom: innerWidth - b.left, width: b.height, height: b.width };
}

const LAID = ['position', 'left', 'top', 'width', 'height', 'transform-origin', 'transform'];
const SIDES = ['--zwo-top', '--zwo-right', '--zwo-bottom', '--zwo-left'];
/** Lays the page down, or stands it up again. It is said again when the window or its edges change. */
export function lay(yes: boolean, edges?: Sides) {
  turned = yes && stands();
  const { style } = document.body;
  for (const name of [...LAID, ...SIDES]) style.removeProperty(name);
  if (!turned) return;
  // What is fixed inside something that is turned is fixed to it, and turns along.
  const values = ['fixed', '0', '0', `${innerHeight}px`, `${innerWidth}px`, '0 0', `translateX(${innerWidth}px) rotate(90deg)`];
  LAID.forEach((name, i) => style.setProperty(name, values[i]));
  if (edges) [edges.right, edges.bottom, edges.left, edges.top].forEach((v, i) => style.setProperty(SIDES[i], `${v}px`));
}
