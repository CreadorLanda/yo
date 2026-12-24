/**
 * The arithmetic of a story or a photo that opens from what was touched,
 * follows the finger and goes back into it (docs/tech/design-system.md, 5.7).
 * All of it runs on the UI thread, once a frame.
 */

/** Where something is on the page, and how round its corners are. */
export type Spot = { x: number; y: number; w: number; h: number; r: number };

const clamp = (v: number, lo: number, hi: number) => {
  'worklet';
  return Math.min(hi, Math.max(lo, v));
};

/**
 * A page the size of the screen, `p` of the way out of the spot it came from
 * and held `dx, dy` away from its place. One formula for opening, dragging and
 * closing, so that letting go halfway carries on from where the finger was.
 */
export function zoomFrame(p: number, dx: number, dy: number, from: Spot | null, W: number, H: number) {
  'worklet';
  const down = Math.max(0, dy);
  const across = down > 0 ? dx : 0;
  const held = 1 - 0.32 * clamp(down / H, 0, 1);
  const small = from ? clamp(from.w / W, 0.08, 1) : 0.9;
  const homeX = from ? from.x + from.w / 2 - W / 2 : across;
  const homeY = from ? from.y + from.h / 2 - H / 2 : down + 72;
  const round = from ? from.r / small : 28;
  const mix = (a: number, b: number) => a + (b - a) * p;
  return {
    x: mix(homeX, across),
    y: mix(homeY, down),
    scale: mix(small, held),
    radius: Math.max(0, mix(round, clamp(down / 5, 0, 28))),
    opacity: clamp(p / 0.35, 0, 1),
    /** How much of what is behind it hides. */
    shade: clamp(p, 0, 1) * (1 - 0.8 * clamp(down / (H * 0.5), 0, 1)),
  };
}

/** Whether a drag that ends `dy` down, going at `vy`, closes the page. */
export function letGo(dy: number, vy: number): boolean {
  'worklet';
  if (dy <= 0 || vy < -200) return false;
  return dy > 110 || vy > 700;
}

/** Which way a drag that has just begun is going. Up is nowhere. */
export function axisOf(dx: number, dy: number): 'x' | 'y' | null {
  'worklet';
  if (Math.abs(dx) > Math.abs(dy)) return 'x';
  return dy > 0 ? 'y' : null;
}

/** How far the eye is from the cube, in widths of the screen. */
export const EYE = 2;

/**
 * A face of the cube, `d` turns from being square on: 0 is the one looked at, 1
 * the next one, -1 the one before. Each turns about its own middle, which is
 * the only turn Android has, so the size and the place are what make the two
 * meet along one edge.
 */
export function cubeFace(d: number, W: number) {
  'worklet';
  if (d === 0) return { x: 0, scale: 1, angle: 0, shade: 0, shown: true };
  const turn = (clamp(d, -1, 1) * Math.PI) / 2;
  const side = d > 0 ? 1 : -1;
  // The edge they share. It is on the glass, as large as life.
  const edge = d > 0 ? d * W - W / 2 : d * W + W / 2;
  return {
    x: edge + side * (W / 2) * Math.cos(turn),
    scale: 1 - Math.abs(Math.sin(turn)) / (2 * EYE),
    angle: (turn * 180) / Math.PI,
    shade: 0.55 * Math.min(1, Math.abs(d)),
    shown: Math.abs(d) < 0.995,
  };
}

/** How far something with nowhere to go gives to a pull of `v`. */
export function pulled(v: number, W: number): number {
  'worklet';
  const reach = W * 0.42;
  return (0.75 * reach * v) / (Math.abs(v) + reach);
}

/** The turn a sideways drag asks for when let go: 1 the next, -1 the one before, 0 none. */
export function turnOf(dx: number, vx: number, W: number): -1 | 0 | 1 {
  'worklet';
  const fast = Math.abs(vx) > 450;
  if (fast) return vx * dx > 0 ? (dx < 0 ? 1 : -1) : 0;
  if (Math.abs(dx) < W * 0.32) return 0;
  return dx < 0 ? 1 : -1;
}
