/**
 * The arithmetic of a story or a photo that opens from what was touched,
 * follows the finger and goes back into it (docs/tech/design-system.md, 5.7).
 * All of it runs on the UI thread, once a frame.
 */

/** Where something is on the page, and how round its corners are. */
export type Spot = { x: number; y: number; w: number; h: number; r: number };

export const clamp = (v: number, lo: number, hi: number) => {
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

/** How large something of `w` by `h` is when all of it is shown on the screen. */
export function fitIn(w: number, h: number, W: number, H: number) {
  'worklet';
  if (!(w > 0 && h > 0)) return { w: W, h: H };
  const k = Math.min(W / w, H / h);
  return { w: w * k, h: h * k };
}

/**
 * A photo on its way out of the bubble it was in, or back. The bubble shows it
 * cut to its own shape, so it is let out of that shape as it grows: `w` by `h`
 * is how much of the page is seen, `fit` the photo's own size on it. Unlike a
 * page it can go either up or down.
 */
export function photoFrame(
  p: number,
  dx: number,
  dy: number,
  from: Spot | null,
  fit: { w: number; h: number },
  W: number,
  H: number,
) {
  'worklet';
  const far = Math.abs(dy);
  const small = from ? Math.max(from.w / fit.w, from.h / fit.h) : 0.9;
  const mix = (a: number, b: number) => a + (b - a) * p;
  return {
    x: mix(from ? from.x + from.w / 2 - W / 2 : dx, dx),
    y: mix(from ? from.y + from.h / 2 - H / 2 : dy, dy),
    scale: mix(small, 1 - 0.32 * clamp(far / H, 0, 1)),
    w: from ? mix(from.w / small, W) : W,
    h: from ? mix(from.h / small, H) : H,
    radius: from ? Math.max(0, mix(from.r / small, 0)) : 0,
    opacity: from ? 1 : clamp(p / 0.35, 0, 1),
    shade: clamp(p, 0, 1) * (1 - 0.8 * clamp(far / (H * 0.5), 0, 1)),
  };
}

/**
 * A game on its way out of its card, or back. The card shows a piece of a cover
 * that is `shape` wide for its height: all of its width, from `cut` of its
 * height down. The page shows the whole of it, filling the screen. `left` and
 * `top` are how far the page is moved inside the hole it is seen through, so
 * that the picture in the card and the one on the page are always one.
 */
export function coverFrame(p: number, dx: number, dy: number, from: Spot | null, cut: number, W: number, H: number, shape: number) {
  'worklet';
  const w = Math.max(W, H * shape);
  const h = w / shape;
  const away = from ? 1 - p : 0;
  const f = photoFrame(p, dx, dy, from, { w, h }, W, H);
  return {
    ...f,
    // Held away from its place it has corners, as a story has.
    radius: f.radius + p * clamp(dy / 5, 0, 28),
    left: (away * (w - W)) / 2,
    top: -away * ((H - h) / 2 + cut * h),
  };
}

/** A part of a page, in the page's own points. */
export type Part = { x: number; y: number; w: number; h: number };

/**
 * A page on its way out of a tile that shows only a part of it: its picture.
 * The page is seen through a hole that is no more than that part when it lies
 * on the tile, and all of it when it is open, so the picture on the tile and the
 * one on the page are always the same one. `left` and `top` are where the hole
 * is on the page, which moves the other way inside it.
 */
export function partFrame(p: number, dx: number, dy: number, from: Spot | null, part: Part, W: number, H: number) {
  'worklet';
  const down = Math.max(0, dy);
  const across = down > 0 ? dx : 0;
  const mix = (a: number, b: number) => a + (b - a) * p;
  const held = 1 - 0.32 * clamp(down / H, 0, 1);
  const shade = clamp(p, 0, 1) * (1 - 0.8 * clamp(down / (H * 0.5), 0, 1));
  if (!from) {
    // Nowhere to go back to: it leaves downwards, whole, as a page does.
    return { left: 0, top: 0, w: W, h: H, x: across, y: mix(down + 72, down), scale: mix(0.9, held), radius: Math.max(0, mix(28, clamp(down / 5, 0, 28))), opacity: clamp(p / 0.35, 0, 1), shade };
  }
  const small = Math.max(from.w / part.w, from.h / part.h);
  // The hole keeps the shape of the tile, from the top of the part and the middle of its width.
  const [w0, h0] = [from.w / small, from.h / small];
  const [x0, y0] = [part.x + (part.w - w0) / 2, part.y];
  const [w, h, left, top] = [mix(w0, W), mix(h0, H), mix(x0, 0), mix(y0, 0)];
  return {
    left,
    top,
    w,
    h,
    // From the middle of the hole as it lies on the page to the middle of the tile, or of the glass.
    x: mix(from.x + from.w / 2, W / 2 + across) - (left + w / 2),
    y: mix(from.y + from.h / 2, H / 2 + down) - (top + h / 2),
    scale: mix(small, held),
    radius: Math.max(0, mix(from.r / small, clamp(down / 5, 0, 28))),
    opacity: 1,
    shade,
  };
}

/** Whether a drag that ends `dy` down, going at `vy`, closes the page. */
export function letGo(dy: number, vy: number): boolean {
  'worklet';
  if (dy <= 0 || vy < -200) return false;
  return dy > 90 || vy > 600;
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
