// Colours are worked out in OKLCH, where the same step looks the same in every
// hue, so one set of numbers dresses any theme.
export type Lab = [number, number, number];
export type Rgb = [number, number, number];

const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gam = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

export function hexToRgb(hex: string): Rgb {
  let h = hex.replace('#', '');
  if (h.length < 6) h = [...h.slice(0, 3)].map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  return Number.isNaN(n) ? [0.5, 0.5, 0.5] : [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function rgbToLab([r0, g0, b0]: Rgb): Lab {
  const r = lin(r0),
    g = lin(g0),
    b = lin(b0);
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

/** A colour that a screen can show: chroma gives way, never the hue or the lightness. */
export function lch(L: number, C: number, H: number): Lab {
  const h = (H * Math.PI) / 180;
  for (let c = C; c > 0; c -= 0.004) {
    const lab: Lab = [L, c * Math.cos(h), c * Math.sin(h)];
    if (raw(lab).every((v) => v >= -0.0005 && v <= 1.0005)) return lab;
  }
  return [L, 0, 0];
}

export const labToRgb = (lab: Lab): Rgb => raw(lab).map((v) => Math.min(1, Math.max(0, gam(Math.max(0, v))))) as Rgb;
export const hueOf = (hex: string) => {
  const [, a, b] = rgbToLab(hexToRgb(hex));
  return Math.hypot(a, b) < 0.02 ? 270 : ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
};
export const chromaOf = (hex: string) => {
  const [, a, b] = rgbToLab(hexToRgb(hex));
  return Math.hypot(a, b);
};
export const mix = (a: Lab, b: Lab, t: number): Lab => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const css = (lab: Lab, alpha = 1) => {
  const [r, g, b] = labToRgb(lab).map((v) => Math.round(v * 255));
  return alpha === 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha})`;
};
/**
 * Gives a colour to the page, by its name: `var(--ink)`, and `rgb(var(--ink-rgb)/60%)`
 * for a part of it, which an old web view knows too.
 */
export const wear = (on: CSSStyleDeclaration, colours: Record<string, Lab>) => {
  for (const [name, lab] of Object.entries(colours)) {
    on.setProperty(`--${name}`, css(lab));
    on.setProperty(
      `--${name}-rgb`,
      labToRgb(lab)
        .map((v) => Math.round(v * 255))
        .join(' '),
    );
  }
};
/** Relative luminance, as WCAG counts it. */
export const light = (lab: Lab) => {
  const [r, g, b] = labToRgb(lab).map(lin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
