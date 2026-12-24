/**
 * The shape of the cloth that is pulled over a chat: a hem in a V, with its tip
 * under the finger, y = ay − m·|x − ax|.
 *
 * Numbers and strings only, no imports, and every function a worklet: the same
 * code draws the hem on the screen's own thread and runs in a plain test.
 */

/** The tip of the cloth, and how much the hem rises per point to each side. */
export type Hem = { ax: number; ay: number; m: number };

/** Stiffness and damping ratio, as they were tried by hand in the prototype. */
export const SPRINGS = {
  follow: [620, 0.95],
  fly: [300, 0.84],
  land: [420, 0.72],
  cloth: [170, 0.9],
  pull: [260, 1],
  open: [150, 0.94],
  close: [190, 0.86],
  swing: [300, 0.5],
  press: [520, 0.62],
} as const;

/** For `withSpring`. The mass is said aloud: Reanimated's own is not 1. */
export function spring(k: number, ratio: number, velocity = 0): { mass: 1; stiffness: number; damping: number; velocity: number } {
  'worklet';
  return { mass: 1, stiffness: k, damping: 2 * ratio * Math.sqrt(k), velocity };
}

const clamp = (v: number, lo: number, hi: number) => {
  'worklet';
  return Math.min(hi, Math.max(lo, v));
};

/** 0 to 1, slow at both ends. */
export const smooth = (t: number) => {
  'worklet';
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};

/** The largest distance from the tip to a side. */
const reach = (w: number, ax: number) => {
  'worklet';
  return Math.max(ax, w - ax);
};

/**
 * The hem and the cloth above it, as SVG paths. With `flip`, the cloth comes up
 * from an edge at that height instead. `lift` moves both up, for a strip that
 * does not begin at the top.
 */
export function hemPath(w: number, { ax, ay, m }: Hem, flip?: number, lift = 0): { line: string; area: string } {
  'worklet';
  if (ay <= 0) return { line: '', area: '' };
  const at = (x: number, y: number) => {
    'worklet';
    return `${x.toFixed(1)} ${((flip === undefined ? y : flip - y) - lift).toFixed(1)}`;
  };
  // Where each arm ends: at the side, or at the top when it gets there first.
  const left = ay - m * ax;
  const right = ay - m * (w - ax);
  const a = left >= 0 ? [0, left] : [Math.max(0, ax - ay / m), 0];
  const b = right >= 0 ? [w, right] : [Math.min(w, ax + ay / m), 0];
  // The tip is rounded, and each arm sags a little, less as it flattens: the
  // hem turns over while it moves, and must not jump as it does.
  const r = clamp(ay * 0.16, 5, 26);
  const e = [ax - r, ay - m * r];
  const d = [ax + r, ay - m * r];
  const sag = (p: number[], q: number[]) => {
    'worklet';
    const drop = Math.hypot(q[0] - p[0], q[1] - p[1]) * 0.07 * clamp(m / 0.2, -1, 1);
    return at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - drop);
  };
  const low = `Q${sag(a, e)} ${at(e[0], e[1])} Q${at(ax, ay + m * r * 0.3)} ${at(d[0], d[1])} Q${sag(d, b)} ${at(b[0], b[1])}`;
  return {
    line: `M${at(a[0], a[1])} ${low}`,
    area: `M${at(a[0], 0)} L${at(a[0], a[1])} ${low} L${at(b[0], 0)} Z`,
  };
}

const MARGIN = 30;
/** What is drawn of the hem is no taller than this, wherever it is. */
const stripHeight = (w: number) => {
  'worklet';
  return Math.ceil(Math.max(260, 0.34 * w + 60));
};

/**
 * Where the strip with the hem in it lies. Redrawing the whole screen on every
 * frame is what a phone cannot do; above the strip the cloth is a plain block.
 */
export function strip(w: number, { ax, ay, m }: Hem): { top: number; height: number } {
  'worklet';
  const height = stripHeight(w);
  return { top: ay + Math.max(0, -m) * reach(w, ax) + MARGIN - height, height };
}

/**
 * The same hem with its arms no steeper than the strip can hold. It only bites
 * halfway through closing, on wide screens most, and it bites little by little.
 */
export function calm(w: number, { ax, ay, m }: Hem): Hem {
  'worklet';
  const room = stripHeight(w) - 2 * MARGIN;
  const most = (room / reach(w, ax)) * Math.max(1, room / Math.max(1, ay));
  return { ax, ay, m: Math.min(m, most) };
}

/** How far above the hem the folds are cut: half the woven band, and the sag. */
export function rise(w: number, { ax, m }: Hem): number {
  'worklet';
  const d = reach(w, ax);
  return 9 + 0.036 * Math.hypot(d, m * d);
}

/** The cloth pulled right down, with the corners of its V below the screen. */
export function opened(w: number, h: number): Hem {
  'worklet';
  return { ax: w / 2, ay: h + Math.max(90, 0.169 * w + 19), m: 0.3 };
}

/**
 * The V of the cut, as two boxes of 2r × r, one inside the other. Both turn
 * about the middle of their lower side, which is at (x, y): the outer one by
 * −turn, the inner by 2·turn. What both show is what lies above both arms.
 * Animating two rotations is cheap everywhere; animating a clip path is not.
 */
export function boxes(w: number, h: number, hem: Hem): { r: number; x: number; y: number; turn: number } {
  'worklet';
  const y = hem.ay - rise(w, hem);
  const slope = Math.max(0, hem.m);
  // No point of the screen is further than this from the tip.
  const r = Math.ceil(Math.hypot(w, opened(w, h).ay));
  const covers = y - slope * reach(w, hem.ax) >= h;
  return { r, x: hem.ax, y, turn: covers ? 0 : Math.atan(slope) };
}

/** Where a finger that moved by (dx, dy) takes the tip from where it was. */
export function pulled(rest: Hem, w: number, dx: number, dy: number, closing = false): Hem {
  'worklet';
  const ax = clamp(rest.ax + dx, 0, w);
  if (closing) return { ax, ay: rest.ay + Math.min(0, dy), m: -0.22 };
  const flat = smooth(dy / 320);
  return { ax, ay: Math.max(rest.ay - 12, rest.ay + dy), m: rest.m * (1 - flat) + 0.34 * flat };
}

/**
 * The speed a finger lets go with, `since` milliseconds after it last moved.
 * One that has stopped has none, but a browser still tells the speed it had.
 */
export function letGo(velocity: number, since: number): number {
  'worklet';
  return since > 80 ? 0 : velocity;
}

/**
 * How much of the screen a cloth is over: 0 at rest, 1 when it covers it all.
 * One that was not pulled (`out`) covers nothing, even while it walks from one
 * resting place to another.
 */
export function coverage({ out, ay, rest, h }: { out: boolean; ay: number; rest: number; h: number }): number {
  'worklet';
  return out ? Math.min(1, Math.max(0, (ay - rest) / Math.max(1, h - rest))) : 0;
}

/** A flick, or a third of the way down without a flick back. */
export function opensOnRelease({ dy, vy, h }: { dy: number; vy: number; h: number }): boolean {
  'worklet';
  return vy > 420 || (dy > h * 0.3 && vy > -300);
}

export function closesOnRelease({ dy, vy, h }: { dy: number; vy: number; h: number }): boolean {
  'worklet';
  return vy < -350 || dy < -h * 0.24;
}
