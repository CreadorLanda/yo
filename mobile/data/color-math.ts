/**
 * Colours as numbers: laying one on another, measuring what can be read, and
 * moving a colour just as far as reading needs. Mixing happens in OKLab, where
 * equal steps look equal and a colour that gets darker stays the same colour.
 *
 * Nothing here throws. Themes are written by hand and shared between people,
 * so a colour that cannot be read counts as black rather than breaking a screen.
 */

export type Rgba = readonly [number, number, number, number];
type Lab = readonly [number, number, number];

const BLACK: Rgba = [0, 0, 0, 1];

/** `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, `rgb()`, `rgba()` or `transparent`. */
export function toRgba(color: string): Rgba {
  const c = String(color ?? '').trim().toLowerCase();
  if (c === 'transparent') return [0, 0, 0, 0];
  const hex = /^#([0-9a-f]+)$/.exec(c)?.[1];
  if (hex && [3, 4, 6, 8].includes(hex.length)) {
    const full = hex.length < 5 ? [...hex].map((h) => h + h).join('') : hex;
    const at = (i: number) => parseInt(full.slice(i, i + 2), 16);
    return [at(0), at(2), at(4), full.length === 8 ? at(6) / 255 : 1];
  }
  const parts = /^rgba?\(([^)]+)\)$/.exec(c)?.[1].split(/[\s,/]+/).filter(Boolean).map(Number);
  if (!parts || parts.length < 3 || parts.length > 4 || parts.some((v) => !Number.isFinite(v))) return BLACK;
  const byte = (v: number) => Math.min(255, Math.max(0, v));
  return [byte(parts[0]), byte(parts[1]), byte(parts[2]), Math.min(1, Math.max(0, parts[3] ?? 1))];
}

const toHex = (rgb: readonly number[]) =>
  `#${rgb.map((v) => Math.min(255, Math.max(0, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;

/** What is seen when `top`, which may be let through, lies on `under`. */
export function over(top: string, under: string): string {
  const [r, g, b, a] = toRgba(top);
  const u = toRgba(under);
  return toHex([r, g, b].map((v, i) => v * a + u[i] * (1 - a)));
}

const linear = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
const encoded = (v: number) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

function luminance(color: string): number {
  const [r, g, b] = toRgba(color);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** The WCAG ratio, 1 to 21, of an ink as it lands on an opaque ground. */
export function contrast(ink: string, ground: string): number {
  const [x, y] = [luminance(over(ink, ground)), luminance(ground)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** The least of an ink's contrasts, over every ground it can meet. */
export const worst = (ink: string, grounds: readonly string[]): number =>
  Math.min(...grounds.map((g) => contrast(ink, g)));

/** Lightness 0 to 1, then the two colour axes. */
export function toLab(color: string): Lab {
  const [r, g, b] = toRgba(color).slice(0, 3).map(linear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function fromLab([L, a, b]: Lab): string {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return toHex(
    [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ].map((v) => encoded(Math.max(0, v))),
  );
}

export function mix(a: string, b: string, t: number): string {
  const [x, y] = [toLab(a), toLab(b)];
  return fromLab([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
}

/** A colour with its lightness and its strength multiplied. */
export function shade(color: string, light: number, chroma: number): string {
  const [L, a, b] = toLab(color);
  return fromLab([L * light, a * chroma, b * chroma]);
}

/**
 * The colour itself when it already reads on every ground. Otherwise the
 * nearest one that does, lighter or darker, never another hue. When none
 * does, it pales or deepens towards white or black, whichever reads best, and
 * ends there if it has to.
 */
export function tune(color: string, grounds: readonly string[], target: number): string {
  if (worst(color, grounds) >= target) return color;
  const [L, a, b] = toLab(color);
  for (let step = 0.01; step <= 1; step += 0.01) {
    for (const next of [L - step, L + step]) {
      if (next < 0 || next > 1) continue;
      const tried = fromLab([next, a, b]);
      if (worst(tried, grounds) >= target) return tried;
    }
  }
  const end = worst('#000000', grounds) >= worst('#ffffff', grounds) ? '#000000' : '#ffffff';
  for (let t = 0.05; t < 1; t += 0.05) {
    const tried = mix(color, end, t);
    if (worst(tried, grounds) >= target) return tried;
  }
  return end;
}
