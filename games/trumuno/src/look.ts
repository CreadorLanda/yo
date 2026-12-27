// The colours of a match, out of the theme: a late afternoon for light themes and
// a night under the lamps for dark ones. The earth stays earth in every theme.
import { Color, SRGBColorSpace } from 'three';
import { chromaOf, hexToRgb, hueOf, labToRgb, lch as pure, mix, rgbToLab, type Lab } from '../../sdk/color';

export type Theme = { dark: boolean; main: string };
export const paint = (lab: Lab) => {
  const [r, g, b] = labToRgb(lab);
  return new Color().setRGB(r, g, b, SRGBColorSpace);
};
export const hex = (h: string) => rgbToLab(hexToRgb(h));

export type Look = ReturnType<typeof makeLook>;
export function makeLook(theme: Theme) {
  const dark = theme.dark,
    hue = hueOf(theme.main),
    much = Math.min(1, Math.max(0.12, chromaOf(theme.main) / 0.1));
  const lch = (L: number, C: number, H: number) => pure(L, C * much, H);
  const house = much < 0.5 || (hue > 268 && hue < 302),
    other = (hue + 180) % 360;
  const gold = house ? hex('#FFB90F') : pure(0.84, 0.16, other);
  const main = much < 0.3 ? (dark ? pure(0.95, 0.01, hue) : pure(0.27, 0.01, hue)) : lch(dark ? 0.6 : 0.5, 0.23, hue);
  return {
    dark,
    hue,
    main,
    gold,
    ink: lch(0.2, 0.06, hue),
    paper: hex('#FFFCF6'),
    sky: dark
      ? { top: lch(0.12, 0.05, hue), mid: lch(0.21, 0.095, hue + 4), low: lch(0.4, 0.14, hue + 34), under: lch(0.3, 0.1, hue + 20) }
      : {
          top: lch(0.56, 0.17, hue),
          mid: lch(0.74, 0.125, hue + 16),
          low: mix(lch(0.88, 0.08, hue + 60), pure(0.92, 0.085, 72), 0.62),
          under: pure(0.86, 0.08, 62),
        },
    disc: dark ? lch(0.95, 0.03, hue + 30) : pure(0.985, 0.055, 88),
    glow: dark ? lch(0.62, 0.12, hue + 10) : pure(0.88, 0.13, 72),
    sun: dark ? pure(0.95, 0.05, 82) : pure(0.92, 0.1, 68),
    sunPower: dark ? 2.5 : 3.3,
    above: dark ? mix(lch(0.46, 0.13, hue), pure(0.44, 0.09, 288), 0.35) : mix(lch(0.74, 0.12, hue + 2), pure(0.74, 0.08, 292), 0.55),
    below: dark ? lch(0.22, 0.05, hue + 40) : pure(0.55, 0.11, 42),
    airPower: dark ? 1.35 : 1.6,
    /** Light that comes back from the side of the eye, or faces would be lost against the sun. */
    fill: dark ? pure(0.93, 0.05, 84) : mix(pure(0.95, 0.05, 70), lch(0.86, 0.09, hue), 0.45),
    fillPower: dark ? 1.35 : 1.15,
    wall: dark ? lch(0.34, 0.15, hue) : lch(0.44, 0.19, hue),
    rim: dark ? lch(0.8, 0.09, hue) : pure(0.94, 0.1, 74),
    haze: dark ? lch(0.27, 0.1, hue + 14) : mix(pure(0.86, 0.085, 58), lch(0.8, 0.1, hue + 20), 0.42),
    earth: dark
      ? [pure(0.5, 0.09, 42), pure(0.42, 0.085, 38), pure(0.58, 0.085, 50)]
      : [pure(0.69, 0.13, 50), pure(0.6, 0.135, 43), pure(0.79, 0.11, 64)],
    chalk: pure(0.93, 0.02, 80),
    // Where the shirts of the theme are white, theirs are dark: nobody passes to the wrong side.
    foe: main[0] > 0.8 ? pure(0.36, 0.03, 40) : dark ? pure(0.9, 0.02, 80) : hex('#FFFCF6'),
    foeTrim: lch(0.3, 0.09, hue),
    keeper: gold,
  };
}

/** Skin and hair as people have them, never a caricature. */
export const SKIN = [pure(0.5, 0.075, 48), pure(0.44, 0.07, 44), pure(0.56, 0.082, 53), pure(0.39, 0.06, 42), pure(0.62, 0.085, 57)];
export const HAIR = [pure(0.2, 0.018, 40), pure(0.17, 0.01, 300), pure(0.24, 0.03, 40)];
