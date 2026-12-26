/**
 * Colours are worked out in OKLab, where the same step looks the same in every hue, so one set
 * of numbers dresses any theme.
 */
export type Lab = [L: number, a: number, b: number];
export type Rgb = [r: number, g: number, b: number];

const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gam = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

export function hexToLab(hex: string): Lab {
  let h = hex.replace('#', '');
  if (h.length < 6) h = [...h.slice(0, 3)].map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  if (Number.isNaN(n)) return [0.6, 0, 0];
  const [r, g, b] = [lin(((n >> 16) & 255) / 255), lin(((n >> 8) & 255) / 255), lin((n & 255) / 255)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

const raw = ([L, a, b]: Lab): Rgb => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
};
const shown = (c: Rgb) => c.every((v) => v >= -0.0005 && v <= 1.0005);

/** A colour that a screen can show: chroma gives way, never the hue or the lightness. */
export function lch(L: number, C: number, H: number): Lab {
  const h = (H * Math.PI) / 180;
  for (let c = C; c > 0; c -= 0.004) {
    const lab: Lab = [L, c * Math.cos(h), c * Math.sin(h)];
    if (shown(raw(lab))) return lab;
  }
  return [L, 0, 0];
}
/** In linear light, as a shader wants it. */
export const linear = (lab: Lab): Rgb => raw(lab).map((v) => Math.min(1, Math.max(0, v))) as Rgb;
/** As on a screen, 0 to 1. */
export const screen = (lab: Lab): Rgb => linear(lab).map(gam) as Rgb;
export const hueOf = ([, a, b]: Lab) => (Math.hypot(a, b) < 0.02 ? 270 : ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360);
export const chromaOf = ([, a, b]: Lab) => Math.hypot(a, b);
export const mix = (a: Lab, b: Lab, t: number): Lab => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const css = (lab: Lab, alpha = 1) => {
  const [r, g, b] = screen(lab).map((v) => Math.round(v * 255));
  return `rgba(${r},${g},${b},${alpha})`;
};

/** `#RRGGBB` of one of the kit, or of what is that already. */
export const hexOf = (name: string, light = 0) => {
  const lab = name in KIT ? KIT[name as keyof typeof KIT] : hexToLab(name);
  return `#${screen(light ? tone(lab, light) : lab).map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
};

/** Lighter or darker, more or less of the colour, and turned to another hue: `tone(KIT.wood, 0.05)`. */
export function tone(c: Lab, light = 0, much = 1, turn = 0): Lab {
  return lch(Math.min(1, Math.max(0, c[0] + light)), chromaOf(c) * much, ((Math.atan2(c[2], c[1]) * 180) / Math.PI + 360 + turn) % 360);
}

/** The colours of the kit. Of one family: warm ones that lean to the earth, cool ones that lean to the sea, and none that shouts. */
export const KIT = {
  clay: lch(0.61, 0.125, 41),
  sand: lch(0.85, 0.068, 82),
  sun: lch(0.835, 0.155, 80),
  coral: lch(0.695, 0.158, 31),
  rose: lch(0.77, 0.105, 8),
  plum: lch(0.45, 0.115, 345),
  night: lch(0.33, 0.075, 276),
  sea: lch(0.57, 0.1, 228),
  sky: lch(0.79, 0.085, 226),
  mint: lch(0.83, 0.085, 172),
  leaf: lch(0.6, 0.125, 134),
  olive: lch(0.56, 0.085, 113),
  wood: lch(0.575, 0.078, 62),
  stone: lch(0.68, 0.018, 74),
  bone: lch(0.91, 0.032, 86),
  snow: lch(0.965, 0.008, 240),
  ink: lch(0.27, 0.03, 285),
} as const satisfies Record<string, Lab>;
export type KitColor = keyof typeof KIT;
