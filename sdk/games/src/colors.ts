// Colours are worked out in OKLab, where the same step looks the same in every hue, so one set of numbers dresses
// a game in any theme.
import type { Theme } from './types';

/** Of each seat. They stay apart on light and on dark, and for whoever sees fewer colours. */
export const SEATS = ['#7856E5', '#FE9E0E', '#599EFE', '#F85102', '#139987', '#E864C5', '#41CE84', '#A3503A'];
const GOLD = '#FFB90F';

// Between a screen, the cones of an eye, and OKLab.
const EYE = [0.41222, 0.53633, 0.05145, 0.2119, 0.6807, 0.1074, 0.0883, 0.28172, 0.62998];
const LAB = [0.21045, 0.79362, -0.00407, 1.978, -2.42859, 0.45059, 0.0259, 0.78277, -0.80868];
const LAB_EYE = [1, 0.39634, 0.2158, 1, -0.10556, -0.06385, 1, -0.08948, -1.29149];
const EYE_SCREEN = [4.07674, -3.30771, 0.23097, -1.26844, 2.60976, -0.34132, -0.0042, -0.70342, 1.70761];
const turn = (by: number[], [x, y, z]: number[]) => [0, 3, 6].map((i) => by[i] * x + by[i + 1] * y + by[i + 2] * z);
const three = [0, 1, 2];

/** How much light there is in each channel, from 0 to 1, of `#rgb`, `#rrggbb` or `rgb(…)`. */
function channels(css: string): number[] {
  const hex = css[0] === '#' ? css.slice(1) : '';
  const wide = hex.length < 6 ? hex.replace(/./g, '$&$&') : hex;
  const all = hex ? three.map((i) => parseInt(wide.substr(i * 2, 2), 16)) : (css.match(/[\d.]+/g) ?? []).map(Number);
  return three.map((i) => {
    const v = (all[i] >= 0 ? all[i] : 128) / 255;
    return v < 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
}
const toLab = (css: string) => turn(LAB, turn(EYE, channels(css)).map(Math.cbrt));
const toLight = (lab: number[]) =>
  turn(
    EYE_SCREEN,
    turn(LAB_EYE, lab).map((v) => v ** 3),
  );

/** As a screen can show it: the colour gives way, never how light it is. */
function toHex([light, a, b]: number[]): string {
  let much = 1;
  while (much > 0.02 && toLight([light, a * much, b * much]).some((v) => v < -0.001 || v > 1.001)) much -= 0.02;
  const all = toLight([light, a * much, b * much]).map((v) => (v < 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
  return `#${all
    .map((v) =>
      Math.round(Math.min(1, Math.max(0, v)) * 255 + 256)
        .toString(16)
        .slice(1),
    )
    .join('')}`;
}

export function mix(a: string, b: string, much: number): string {
  const [from, to] = [toLab(a), toLab(b)];
  return toHex(from.map((v, i) => v + (to[i] - v) * Math.min(1, Math.max(0, much))));
}

export function dress(main: string, dark: boolean): Theme {
  const [light, a, b] = toLab(main);
  const hue = Math.atan2(b, a);
  // A theme without colour gives a game without colour: greys, and the gold.
  const plain = Math.hypot(a, b) < 0.03;
  const tone = (l: number, much: number, way = hue) => toHex(plain ? [l, 0, 0] : [l, much * Math.cos(way), much * Math.sin(way)]);
  return {
    dark,
    main: toHex([light, a, b]),
    // At this lightness, white and black words are as easy to read: 4.2 to 1, as WCAG counts it, and more on either side.
    onMain: light < 0.58 ? tone(0.99, 0.005) : tone(0.2, 0.035),
    // The violet of the house is a turn of -1.3 of these, and goes with its gold.
    pop: plain || Math.abs(hue + 1.3) < 0.3 ? GOLD : tone(dark ? 0.83 : 0.79, 0.165, hue + Math.PI),
    ground: dark ? tone(0.175, 0.018) : tone(0.977, 0.008),
    card: dark ? tone(0.245, 0.028) : tone(0.932, 0.022),
    ink: dark ? tone(0.955, 0.01) : tone(0.215, 0.035),
    dim: dark ? tone(0.73, 0.025) : tone(0.48, 0.035),
  };
}
