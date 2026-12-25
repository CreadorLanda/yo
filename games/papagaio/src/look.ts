// What a theme does to the sky. The sky wears the hue of the person's theme and
// the kite its opposite; the higher it flies the deeper the sky gets.
import { chromaOf, hexToRgb, hueOf, lch as pure, mix, rgbToLab, type Lab } from '../../sdk/color';

export type Theme = { dark: boolean; main: string };
/** From the horizon up. */
export type Sky = [Lab, Lab, Lab, Lab];

type Stop = [number, [number, number, number][]];
// Lightness, chroma, and how far the hue leans from the theme's.
const LIGHT: Stop[] = [
  [
    0,
    [
      [0.955, 0.045, 48],
      [0.9, 0.07, 26],
      [0.79, 0.115, 8],
      [0.67, 0.16, 0],
    ],
  ],
  [
    350,
    [
      [0.9, 0.075, 34],
      [0.8, 0.115, 14],
      [0.67, 0.16, 2],
      [0.545, 0.195, 0],
    ],
  ],
  [
    800,
    [
      [0.77, 0.13, 20],
      [0.62, 0.175, 6],
      [0.475, 0.2, 0],
      [0.35, 0.18, -2],
    ],
  ],
  [
    1300,
    [
      [0.56, 0.18, 12],
      [0.42, 0.18, 0],
      [0.29, 0.145, -4],
      [0.195, 0.09, -6],
    ],
  ],
  [
    2200,
    [
      [0.4, 0.17, -14],
      [0.28, 0.13, -10],
      [0.18, 0.08, -8],
      [0.115, 0.04, -6],
    ],
  ],
];
const DARK: Stop[] = [
  [
    0,
    [
      [0.5, 0.15, 48],
      [0.36, 0.145, 22],
      [0.235, 0.095, 6],
      [0.16, 0.045, 0],
    ],
  ],
  [
    350,
    [
      [0.41, 0.15, 32],
      [0.29, 0.12, 14],
      [0.19, 0.07, 4],
      [0.135, 0.032, 0],
    ],
  ],
  [
    800,
    [
      [0.33, 0.14, 16],
      [0.23, 0.095, 6],
      [0.155, 0.05, 0],
      [0.115, 0.022, 0],
    ],
  ],
  [
    1300,
    [
      [0.29, 0.13, 0],
      [0.195, 0.08, -4],
      [0.13, 0.04, -4],
      [0.095, 0.016, 0],
    ],
  ],
  [
    2200,
    [
      [0.27, 0.125, -20],
      [0.17, 0.07, -14],
      [0.11, 0.032, -8],
      [0.08, 0.012, 0],
    ],
  ],
];

export type Look = ReturnType<typeof makeLook>;

export function makeLook(theme: Theme) {
  const hue = hueOf(theme.main);
  // A theme without colour has a sky without colour: greys, and a gold kite.
  const much = Math.min(1, Math.max(0.1, chromaOf(theme.main) / 0.1));
  const lch = (L: number, C: number, H: number) => pure(L, C * much, H);
  const stops = theme.dark ? DARK : LIGHT;
  const at = (m: number, i: number): Lab => {
    let k = 0;
    while (k < stops.length - 2 && m > stops[k + 1][0]) k++;
    const [a, b] = [stops[k], stops[k + 1]];
    const t = Math.min(1, Math.max(0, (m - a[0]) / (b[0] - a[0])));
    const s = t * t * (3 - 2 * t);
    const [p, q] = [a[1][i], b[1][i]];
    return mix(lch(p[0], p[1], hue + p[2]), lch(q[0], q[1], hue + q[2]), s);
  };
  const house = much < 0.5 || (hue > 268 && hue < 302);
  const other = (hue + 180) % 360;
  return {
    dark: theme.dark,
    hue,
    sky: (m: number): Sky => [at(m, 0), at(m, 1), at(m, 2), at(m, 3)],
    /** The whole way up in one sky, for the drawing at the end. */
    whole: (m: number): Sky => [at(0, 0), at(m * 0.3, 1), at(m * 0.7, 2), at(m, 3)],
    /** The disc behind it all: a sun by day, the moon at night. */
    disc: theme.dark ? lch(0.965, 0.03, hue + 30) : pure(0.995, 0.022, 90),
    /** The sun when it is going down. */
    dusk: pure(0.93, 0.095, 82),
    /** The kite: paper, and the opposite of the sky. */
    paper: rgbToLab(hexToRgb('#FFFCF6')),
    accent: house ? rgbToLab(hexToRgb('#FFB90F')) : pure(0.83, 0.165, other),
    deep: house ? rgbToLab(hexToRgb('#E58A00')) : pure(0.7, 0.17, other - 8),
    ink: lch(0.2, 0.06, hue),
    /** The land, from far to near. */
    land: theme.dark
      ? [lch(0.3, 0.12, hue + 18), lch(0.215, 0.085, hue + 8), lch(0.12, 0.04, hue)]
      : [lch(0.79, 0.09, hue + 22), lch(0.585, 0.15, hue + 8), lch(0.27, 0.125, hue)],
    /** Where the light catches the roof, and her hair. */
    edge: theme.dark ? lch(0.2, 0.07, hue) : lch(0.33, 0.145, hue),
    hair: theme.dark ? lch(0.15, 0.03, hue) : lch(0.21, 0.05, hue),
    window: rgbToLab(hexToRgb('#FFD36B')),
    cloud: theme.dark ? [lch(0.56, 0.115, hue + 16), lch(0.24, 0.085, hue + 2)] : [lch(0.995, 0.012, hue + 30), lch(0.815, 0.095, hue + 10)],
    aurora: [pure(0.84, 0.15, (hue + 235) % 360), pure(0.7, 0.2, hue + 26)],
    petal: theme.dark ? lch(0.72, 0.15, hue + 45) : lch(0.985, 0.03, hue + 45),
    wind: theme.dark ? lch(0.9, 0.05, hue) : lch(1, 0, hue),
  };
}
