/**
 * Makes the pictures of our own filters, from the numbers below, and writes them
 * to assets/lens:
 *
 *   bun scripts/lens-art.ts
 *
 * They are the tables of colours and the grain. `__tests__/lens-house.test.ts`
 * holds what is there to what this makes.
 *
 * A table says what each colour becomes. It is worked out in OKLab, where equal
 * steps look equal, and skin is looked after apart: from the darkest to the
 * lightest it keeps its own hue, and dark skin never goes grey.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { writePng } from '../data/lens/png';

type Three = [number, number, number];
type Points = readonly (readonly [x: number, y: number])[];

export type Look = {
  /** In stops: 1 is twice the light. */
  light?: number;
  /** From -1, the blue of shade, to 1, the gold of a low sun. */
  warm?: number;
  /** From -1, green, to 1, magenta. */
  tint?: number;
  /** What each lightness becomes, as a screen writes it, from 0 to 1. */
  curve?: Points;
  /** The same for one colour, after the one above. */
  red?: Points;
  green?: Points;
  blue?: Points;
  /** How strong colours are, and how much more the weak ones gain than the strong. */
  colour?: number;
  even?: number;
  /** A colour laid on the shadows and on the lights: its hue in degrees, and how much of it. */
  shadows?: readonly [hue: number, much: number];
  lights?: readonly [hue: number, much: number];
  /** Some hues apart: where, how wide, how far they turn, and what their strength and light are multiplied by. */
  hues?: readonly { at: number; wide: number; turn?: number; colour?: number; light?: number }[];
  /** How much skin keeps of its own hue. */
  skin?: number;
  /** How much lighter skin may get, from 0 to 1: the darkest tones first, and the lightest. A look is laid on a picture, and is not an opinion of a face. */
  lifts?: readonly [dark: number, light: number];
  /** Every colour stays as light as it was. */
  still?: true;
  /** Grey, seen through a colour: how much of red, green and blue makes the light. */
  grey?: Three;
};

const LOOKS: Record<string, Look> = {
  // Under the filter that looks after skin: what is around a face is quieter, and nothing at all is lighter or darker.
  skin: {
    still: true, warm: 0.02, colour: 1.02, even: 0.1, skin: 0.95,
    hues: [{ at: 255, wide: 50, turn: -5, colour: 0.92 }, { at: 140, wide: 45, turn: 6, colour: 0.88 }],
  },
  // Clean and light, as beside a large window.
  clear: {
    light: 0.12, warm: 0.04, colour: 1.04, even: 0.16, skin: 0.85,
    curve: [[0, 0.012], [0.12, 0.125], [0.3, 0.345], [0.55, 0.62], [0.8, 0.86], [1, 0.995]],
    lights: [80, 0.006], lifts: [0.03, 0.055],
    hues: [{ at: 255, wide: 50, turn: -6, colour: 0.92, light: 1.03 }, { at: 140, wide: 45, turn: 8, colour: 0.88 }],
  },
  // The last hour of the sun: gold on what it touches, blue in the shade.
  late: {
    light: 0.07, warm: 0.27, tint: 0.05, colour: 1.05, even: 0.12, skin: 0.72,
    curve: [[0, 0.035], [0.15, 0.135], [0.4, 0.41], [0.7, 0.75], [1, 0.985]],
    shadows: [262, 0.024], lights: [72, 0.03],
    hues: [{ at: 140, wide: 50, turn: -22, colour: 0.8 }, { at: 255, wide: 45, turn: -12, colour: 0.78 }],
  },
  // Clay and ochre: reds that hold, greens that turn to olive.
  earth: {
    light: 0.02, warm: 0.14, colour: 0.96, even: 0.12, skin: 0.7,
    curve: [[0, 0.02], [0.14, 0.125], [0.4, 0.405], [0.72, 0.76], [1, 0.97]],
    shadows: [45, 0.012], lights: [85, 0.014],
    hues: [{ at: 35, wide: 32, turn: 5, colour: 1.16 }, { at: 142, wide: 55, turn: -30, colour: 0.62, light: 0.95 }, { at: 250, wide: 55, turn: -18, colour: 0.5, light: 0.95 }],
  },
  // A roll of film printed on paper: black that is not black, soft greens, warm whites.
  film: {
    light: 0.07, warm: 0.08, colour: 0.9, even: 0.1, skin: 0.72,
    curve: [[0, 0.075], [0.13, 0.14], [0.38, 0.395], [0.68, 0.745], [0.88, 0.905], [1, 0.95]],
    red: [[0, 0], [0.3, 0.285], [0.7, 0.72], [1, 1]],
    blue: [[0, 0.03], [0.35, 0.355], [0.75, 0.725], [1, 0.93]],
    shadows: [185, 0.02], lights: [82, 0.016],
    hues: [{ at: 140, wide: 48, turn: 14, colour: 0.66 }, { at: 255, wide: 45, turn: -20, colour: 0.76 }, { at: 28, wide: 26, colour: 1.08 }],
  },
  // Salt in the air: pale, cool in the shade, nothing hard.
  sea: {
    light: 0.2, warm: -0.12, tint: -0.04, colour: 0.82, even: 0.16, skin: 0.9,
    curve: [[0, 0.07], [0.14, 0.18], [0.4, 0.475], [0.7, 0.78], [1, 0.985]],
    shadows: [212, 0.026], lights: [100, 0.008], lifts: [0.04, 0.065],
    hues: [{ at: 240, wide: 55, turn: -22, colour: 1.12, light: 1.03 }, { at: 140, wide: 50, turn: 24, colour: 0.85 }],
  },
  // After dark: ink in the shadows, amber where there are lamps.
  night: {
    light: 0, warm: -0.05, colour: 0.98, even: 0.08, skin: 0.72,
    curve: [[0, 0.02], [0.1, 0.082], [0.3, 0.285], [0.6, 0.65], [0.85, 0.905], [1, 0.99]],
    shadows: [222, 0.046], lights: [68, 0.024],
    hues: [{ at: 145, wide: 50, turn: 26, colour: 0.7 }, { at: 65, wide: 30, colour: 1.1 }],
  },
  // A roll forgotten in a drawer: faded, a little pink, with a warm white.
  roll: {
    light: 0.1, warm: 0.12, tint: 0.09, colour: 0.86, even: 0.1, skin: 0.7,
    curve: [[0, 0.1], [0.15, 0.188], [0.42, 0.455], [0.72, 0.755], [1, 0.935]],
    red: [[0, 0.02], [0.4, 0.41], [1, 1]],
    blue: [[0, 0.05], [0.4, 0.405], [0.8, 0.765], [1, 0.9]],
    shadows: [330, 0.016], lights: [75, 0.016], lifts: [0.045, 0.06],
    hues: [{ at: 140, wide: 50, turn: -14, colour: 0.7 }, { at: 255, wide: 45, turn: -20, colour: 0.75 }],
  },
  // Late afternoon at home: soft pink, no weight in the shadows.
  sweet: {
    light: 0.18, warm: 0.03, tint: 0.12, colour: 0.95, even: 0.18, skin: 0.8,
    curve: [[0, 0.075], [0.15, 0.2], [0.42, 0.495], [0.72, 0.785], [1, 0.985]],
    shadows: [325, 0.02], lights: [45, 0.01], lifts: [0.035, 0.065],
    hues: [{ at: 140, wide: 50, turn: 14, colour: 0.7, light: 1.03 }, { at: 255, wide: 50, turn: 16, colour: 0.85, light: 1.04 }, { at: 20, wide: 30, colour: 1.05 }],
  },
  // Black and white with all the greys between: light as if through a yellow glass, which is kind to skin.
  silver: {
    light: 0.04, grey: [0.42, 0.5, 0.08],
    curve: [[0, 0.018], [0.1, 0.082], [0.28, 0.275], [0.5, 0.535], [0.75, 0.8], [0.92, 0.94], [1, 0.985]],
    shadows: [60, 0.004], lights: [85, 0.005], lifts: [0.04, 0.06],
  },
  // A tape recorded over many times.
  tape: {
    light: 0.05, warm: -0.03, tint: 0.05, colour: 1.12, even: 0.05, skin: 0.6,
    curve: [[0, 0.075], [0.15, 0.165], [0.45, 0.47], [0.75, 0.775], [1, 0.94]],
    shadows: [280, 0.02], lights: [190, 0.006],
  },
};

/** How many steps each colour has in a table. Between two of them the card draws a line. */
const STEPS = 32;

const clamp = (v: number, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (from: number, to: number, v: number) => {
  const t = clamp((v - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const fromLinear = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

function toLab([r, g, b]: Three): Three {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function fromLab([L, a, b]: Three): Three {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}

/** A smooth line through the points that never turns back between two of them. */
function curveOf(points: Points): (x: number) => number {
  const n = points.length;
  const slopes = points.slice(1).map(([x, y], i) => (y - points[i][1]) / (x - points[i][0]));
  const at = points.map((_, i) => (i === 0 ? slopes[0] : i === n - 1 ? slopes[n - 2] : slopes[i - 1] * slopes[i] <= 0 ? 0 : (2 * slopes[i - 1] * slopes[i]) / (slopes[i - 1] + slopes[i])));
  return (x) => {
    const v = clamp(x);
    let i = points.findIndex(([px], k) => k < n - 1 && v <= points[k + 1][0] && v >= px);
    if (i < 0) i = n - 2;
    const [[x0, y0], [x1, y1]] = [points[i], points[i + 1]];
    const w = x1 - x0;
    const t = (v - x0) / w;
    return y0 * (1 + 2 * t) * (1 - t) ** 2 + at[i] * w * t * (1 - t) ** 2 + y1 * t * t * (3 - 2 * t) - at[i + 1] * w * t * t * (1 - t);
  };
}

const turned = (a: number, b: number) => ((((a - b) % 360) + 540) % 360) - 180;

/** The way of one look with one colour, both as a screen writes them. */
export function wayOf(look: Look): (rgb: Three) => Three {
  const { light = 0, warm = 0, tint = 0, colour = 1, even = 0, shadows, lights, hues = [], skin = 0, grey, lifts, still } = look;
  const curve = curveOf(look.curve ?? [[0, 0], [1, 1]]);
  const each = [look.red, look.green, look.blue].map((p) => (p ? curveOf(p) : (v: number) => v));
  const gain = 2 ** light;
  // What the light loses in one colour it gains in the others, so that a warmer picture is not a brighter one.
  const raw: Three = [1 + 0.32 * warm + 0.1 * tint, 1 - 0.02 * warm - 0.16 * tint, 1 - 0.42 * warm + 0.1 * tint];
  const kept = 1 / (0.2126 * raw[0] + 0.7152 * raw[1] + 0.0722 * raw[2]);
  return (rgb) => {
    let lin = rgb.map((v, i) => toLinear(v) * gain * raw[i] * kept) as Three;
    if (grey) {
      const y = lin[0] * grey[0] + lin[1] * grey[1] + lin[2] * grey[2];
      lin = [y, y, y];
    }
    const was = toLab(rgb.map(toLinear) as Three);
    const [wasC, wasH] = [Math.hypot(was[1], was[2]), (Math.atan2(was[2], was[1]) * 180) / Math.PI];
    const enc = lin.map((v, i) => clamp(each[i](curve(fromLinear(clamp(v, 0, 1.6)) > 1 ? 1 : fromLinear(clamp(v, 0, 1.6)))))) as Three;
    let [L, a, b] = toLab(enc.map(toLinear) as Three);
    let C = Math.hypot(a, b);
    let H = (Math.atan2(b, a) * 180) / Math.PI;

    C *= colour * (1 + even * (1 - smooth(0.02, 0.2, C)));
    for (const h of hues) {
      const near = Math.exp(-((turned(H, h.at) / h.wide) ** 2) * 1.4) * smooth(0.01, 0.06, C);
      H += (h.turn ?? 0) * near;
      C *= mix(1, h.colour ?? 1, near);
      L *= mix(1, h.light ?? 1, near);
    }
    // Skin of every tone lies on one short arc of hues, and only what lies on it is held. The darkest has little colour of
    // its own, and is the first to go green or blue when the shadows are tinted, so less colour is enough to know it by.
    const dark = 1 - smooth(0.28, 0.5, was[0]);
    const coloured = smooth(mix(0.012, 0.002, dark), mix(0.035, 0.007, dark), wasC);
    const isTone = Math.exp(-((turned(wasH, 58) / mix(24, 34, dark)) ** 2)) * coloured * (1 - smooth(0.13, 0.19, wasC)) * smooth(0.12, 0.22, was[0]);
    const isSkin = grey ? 0 : isTone;
    if (lifts) L -= isTone * Math.max(0, L - was[0] - mix(...lifts, smooth(0.45, 0.8, was[0])));
    const keep = isSkin * skin;
    H += turned(wasH, H) * keep;
    C = mix(C, clamp(C, wasC * 0.92, wasC * 1.18), keep);
    [a, b] = [C * Math.cos((H * Math.PI) / 180), C * Math.sin((H * Math.PI) / 180)];

    const lay = (of: readonly [number, number] | undefined, much: number) => {
      if (!of) return;
      a += Math.cos((of[0] * Math.PI) / 180) * of[1] * much;
      b += Math.sin((of[0] * Math.PI) / 180) * of[1] * much;
    };
    // The deepest shadows take less of it, whatever they are: between two steps of the table, dark skin is next to grey.
    lay(shadows, (1 - smooth(0.12, 0.62, L)) * smooth(0, 0.14, L) * (1 - keep) * mix(1, 0.3, dark));
    lay(lights, smooth(0.5, 0.92, L) * (1 - smooth(0.97, 1, L) * 0.7) * (1 - keep * 0.5));

    if (still) L = was[0];

    // A colour that no screen has is brought in towards grey, and stays the same colour.
    let out = fromLab([L, a, b]);
    if (out.some((v) => v < -1e-4 || v > 1.0001)) {
      let [low, high] = [0, 1];
      for (let i = 0; i < 18; i++) {
        const t = (low + high) / 2;
        if (fromLab([L, a * t, b * t]).some((v) => v < 0 || v > 1)) high = t;
        else low = t;
      }
      out = fromLab([clamp(L), a * low, b * low]);
    }
    return out.map((v) => clamp(fromLinear(clamp(v)))) as Three;
  };
}

/** A row of 32 squares of 32: red goes across, green down, and blue from square to square. */
export function tableOf(look: Look): Uint8Array {
  const way = wayOf(look);
  const points = new Uint8Array(STEPS * STEPS * STEPS * 3);
  for (let b = 0; b < STEPS; b++)
    for (let g = 0; g < STEPS; g++)
      for (let r = 0; r < STEPS; r++) {
        const c = way([r, g, b].map((v) => v / (STEPS - 1)) as Three);
        const at = (g * STEPS * STEPS + b * STEPS + r) * 3;
        for (let k = 0; k < 3; k++) points[at + k] = Math.round(c[k] * 255);
      }
  return writePng(points, STEPS * STEPS, STEPS);
}

/**
 * Grain, as it lies on film: clumps of a few points, and none of the slow stains
 * that plain noise has. It goes round, so its edges meet.
 */
export function grainOf(side = 160): Uint8Array {
  let s = 20261225;
  const next = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const noise = Float64Array.from({ length: side * side }, () => next() + next() + next() + next() - 2);
  const softened = (from: Float64Array, reach: number): Float64Array => {
    const weights = Array.from({ length: 2 * Math.ceil(reach * 3) + 1 }, (_, i) => Math.exp(-((i - Math.ceil(reach * 3)) ** 2) / (2 * reach * reach)));
    const all = weights.reduce((a, b) => a + b, 0);
    const half = (weights.length - 1) / 2;
    const along = (of: Float64Array, dx: number, dy: number) =>
      of.map((_, i) => weights.reduce((sum, w, k) => sum + w * of[((((i / side) | 0) + dy * (k - half) + side) % side) * side + (((i % side) + dx * (k - half) + side) % side)], 0) / all);
    return along(along(from, 1, 0), 0, 1);
  };
  const [fine, coarse] = [softened(noise, 0.75), softened(noise, 2.6)];
  const band = fine.map((v, i) => v - coarse[i]);
  const spread = Math.sqrt(band.reduce((sum, v) => sum + v * v, 0) / band.length);
  return writePng(Uint8Array.from(band, (v) => Math.round(clamp(0.5 + (v / spread) * 0.17) * 255)), side, side);
}

export const pictures: Record<string, () => Uint8Array> = {
  ...Object.fromEntries(Object.entries(LOOKS).map(([name, look]) => [`${name}.png`, () => tableOf(look)])),
  'grain.png': () => grainOf(),
};

if (import.meta.main) {
  const folder = path.join(__dirname, '../assets/lens');
  mkdirSync(folder, { recursive: true });
  for (const [name, make] of Object.entries(pictures)) {
    const bytes = make();
    writeFileSync(path.join(folder, name), bytes);
    console.log(`${name.padEnd(12)} ${(bytes.length / 1024).toFixed(0)} KB`);
  }
}
