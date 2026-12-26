import type { Sky, SkyLook } from '../format.ts';
import type { Theme } from '../seen.ts';
import { chromaOf, hexToLab, hueOf, lch, mix, type Lab } from './color.ts';

/** The light of one hour of the day, in one theme: every colour of the air, and how strong each light is. */
export type Look = {
  name: SkyLook;
  dark: boolean;
  /** Where the sun or the moon is: degrees from the north to the east, and how high it is seen. */
  way: number;
  high: number;
  /** Its light comes from a little higher than where it is seen, or the shadows would never end. */
  from: number;
  disc: Lab;
  /** Half of how wide it is seen, in degrees. */
  wide: number;
  glow: Lab;
  shine: number;

  top: Lab;
  mid: Lab;
  low: Lab;
  under: Lab;

  sun: Lab;
  power: number;
  /** How dark a shadow is: 1 is with no sun at all. */
  shade: number;
  above: Lab;
  around: Lab;
  below: Lab;
  air: [above: number, around: number, below: number];
  rim: Lab;
  edge: number;

  /** From how far away the air is seen, over how many metres it thickens, and how much of it there is at the most. */
  haze: [from: number, over: number, most: number];
  cloud: { lit: Lab; dim: Lab; much: number };
  water: { near: Lab; deep: Lab; foam: Lab };
  stars: number;
  lamps: number;
  /** The leaves and the grass against the light. */
  through: number;
};

/**
 * The hue of a sky for the hue of a theme. A sky may be blue, teal, violet or pink, and never
 * mustard: the hues that no sky has are drawn towards the nearest ones that it does.
 */
export function skyHue(hue: number): number {
  const from = ((hue - 250 + 540) % 360) - 180;
  return (250 + from * 0.56 + 360) % 360;
}

export function lookOf(name: SkyLook, theme: Theme, sky: Sky): Look {
  const main = hexToLab(theme.main);
  const hue = hueOf(main);
  // A theme with no colour gets a sky with a little of its own.
  const much = Math.min(1, chromaOf(main) / 0.11);
  const h = much < 0.25 ? 262 : skyHue(hue);
  const c = (L: number, C: number, H: number) => lch(L, C, (H + 360) % 360);
  /** A colour of the hour, with something of the theme in it. */
  const of = (own: Lab, L: number, C: number, k = 0.35) => mix(own, c(L, C * (0.35 + 0.65 * much), hue), k * (0.3 + 0.7 * much));
  const day: Look = {
    name,
    dark: false,
    way: -42,
    high: 24,
    from: 36,
    disc: c(0.99, 0.03, 90),
    wide: 2.3,
    glow: c(0.9, 0.11, 72),
    shine: 0.5,
    top: c(0.63, 0.135, h),
    mid: c(0.78, 0.095, h + 6),
    low: of(c(0.93, 0.062, 66), 0.9, 0.07, 0.3),
    under: c(0.86, 0.05, 60),
    sun: c(0.94, 0.082, 74),
    power: 1.02,
    shade: 0.94,
    above: mix(c(0.76, 0.095, h + 12), c(0.76, 0.07, 285), 0.45),
    around: c(0.86, 0.042, 58),
    below: c(0.7, 0.085, 58),
    air: [0.66, 0.5, 0.36],
    rim: c(0.96, 0.085, 78),
    edge: 0.85,
    haze: [22, 190, 0.94],
    cloud: { lit: c(0.985, 0.022, 80), dim: mix(c(0.8, 0.065, h + 20), c(0.84, 0.05, 40), 0.35), much: 0.45 },
    water: { near: c(0.82, 0.088, 188), deep: mix(c(0.5, 0.1, 228), c(0.5, 0.1, h), 0.35), foam: c(0.98, 0.012, 100) },
    stars: 0,
    lamps: 0.12,
    through: 1,
  };
  const night: Look = {
    ...day,
    dark: true,
    way: 21,
    high: 17,
    from: 44,
    disc: c(0.965, 0.03, 96),
    wide: 3.1,
    glow: c(0.66, 0.09, h + 6),
    shine: 0.3,
    top: c(0.17, 0.062, h + 6),
    mid: c(0.29, 0.092, h + 4),
    low: of(c(0.47, 0.1, h + 16), 0.5, 0.11, 0.4),
    under: c(0.26, 0.07, h + 10),
    sun: c(0.83, 0.062, 252),
    power: 0.56,
    shade: 0.8,
    above: c(0.55, 0.115, h + 8),
    around: c(0.5, 0.095, h + 14),
    below: c(0.42, 0.075, h + 34),
    air: [0.62, 0.55, 0.42],
    rim: c(0.86, 0.07, 240),
    edge: 0.72,
    haze: [26, 170, 0.92],
    cloud: { lit: c(0.6, 0.075, h + 6), dim: c(0.3, 0.075, h + 2), much: 0.4 },
    water: { near: c(0.5, 0.085, 205), deep: c(0.25, 0.07, h - 8), foam: c(0.86, 0.035, 225) },
    stars: 1,
    lamps: 1,
    through: 0.4,
  };
  const all: Record<SkyLook, () => Look> = {
    theme: () => (theme.dark ? night : day),
    morning: () => ({
      ...day,
      way: 38,
      high: 11,
      from: 25,
      glow: c(0.92, 0.09, 62),
      shine: 0.62,
      top: c(0.7, 0.092, 246),
      mid: c(0.84, 0.056, 236),
      low: of(c(0.945, 0.058, 48), 0.92, 0.05, 0.16),
      under: c(0.88, 0.05, 40),
      sun: c(0.95, 0.075, 68),
      power: 0.98,
      above: c(0.8, 0.075, 262),
      around: c(0.87, 0.042, 30),
      below: c(0.74, 0.06, 60),
      air: [0.68, 0.5, 0.36],
      rim: c(0.97, 0.07, 70),
      edge: 1,
      haze: [12, 120, 0.95],
      cloud: { lit: c(0.985, 0.03, 58), dim: c(0.85, 0.052, 300), much: 0.4 },
      water: { near: c(0.86, 0.065, 190), deep: c(0.6, 0.082, 232), foam: c(0.985, 0.014, 70) },
      lamps: 0.15,
    }),
    noon: () => ({
      ...day,
      way: -58,
      high: 58,
      from: 60,
      disc: c(1, 0, 0),
      wide: 1.8,
      glow: c(0.95, 0.04, 95),
      shine: 0.38,
      top: c(0.58, 0.142, 251),
      mid: c(0.76, 0.104, 236),
      low: c(0.925, 0.045, 212),
      under: c(0.85, 0.04, 210),
      sun: c(0.975, 0.042, 92),
      power: 1.1,
      shade: 0.96,
      above: c(0.8, 0.088, 238),
      around: c(0.88, 0.03, 214),
      below: c(0.76, 0.05, 88),
      air: [0.66, 0.5, 0.4],
      rim: c(0.98, 0.035, 96),
      edge: 0.55,
      haze: [40, 260, 0.9],
      cloud: { lit: c(0.995, 0.005, 90), dim: c(0.84, 0.045, 244), much: 0.5 },
      water: { near: c(0.85, 0.098, 186), deep: c(0.53, 0.118, 236), foam: c(0.99, 0.008, 120) },
      lamps: 0,
      through: 0.8,
    }),
    sunset: () => ({
      ...day,
      way: -14,
      high: 5.6,
      from: 17,
      disc: c(0.95, 0.12, 78),
      wide: 3.4,
      glow: c(0.8, 0.165, 52),
      shine: 0.85,
      top: c(0.43, 0.125, 287),
      mid: c(0.66, 0.145, 6),
      low: c(0.84, 0.148, 63),
      under: c(0.62, 0.13, 30),
      sun: c(0.86, 0.14, 58),
      power: 1.12,
      shade: 0.95,
      above: c(0.6, 0.115, 300),
      around: c(0.7, 0.11, 18),
      below: c(0.55, 0.1, 40),
      air: [0.62, 0.52, 0.36],
      rim: c(0.9, 0.15, 60),
      edge: 1.35,
      haze: [18, 150, 0.95],
      cloud: { lit: c(0.86, 0.13, 40), dim: c(0.55, 0.12, 330), much: 0.5 },
      water: { near: c(0.72, 0.105, 30), deep: c(0.4, 0.105, 312), foam: c(0.94, 0.06, 62) },
      stars: 0.18,
      lamps: 0.8,
      through: 1.5,
    }),
    night: () => ({
      ...night,
      top: c(0.155, 0.056, 268),
      mid: c(0.265, 0.082, 264),
      low: c(0.44, 0.086, 226),
      under: c(0.25, 0.06, 250),
      glow: c(0.7, 0.07, 236),
      above: c(0.55, 0.11, 262),
      around: c(0.5, 0.085, 246),
      below: c(0.4, 0.06, 262),
      cloud: { lit: c(0.62, 0.06, 245), dim: c(0.29, 0.065, 264), much: 0.4 },
      water: { near: c(0.52, 0.09, 200), deep: c(0.24, 0.068, 254), foam: c(0.87, 0.035, 220) },
    }),
    storm: () => ({
      ...day,
      dark: theme.dark,
      way: -30,
      high: 30,
      from: 58,
      disc: c(0.8, 0.02, 200),
      wide: 0,
      glow: c(0.82, 0.035, 170),
      shine: 0.22,
      top: c(0.34, 0.032, 250),
      mid: c(0.47, 0.034, 232),
      low: c(0.71, 0.045, 178),
      under: c(0.5, 0.035, 200),
      sun: c(0.88, 0.025, 200),
      power: 0.42,
      shade: 0.6,
      above: c(0.68, 0.035, 222),
      around: c(0.7, 0.038, 188),
      below: c(0.5, 0.035, 120),
      air: [0.72, 0.56, 0.34],
      rim: c(0.88, 0.035, 200),
      edge: 0.55,
      haze: [10, 78, 0.95],
      cloud: { lit: c(0.62, 0.03, 220), dim: c(0.33, 0.03, 250), much: 0.95 },
      water: { near: c(0.58, 0.062, 180), deep: c(0.33, 0.05, 215), foam: c(0.9, 0.015, 190) },
      lamps: 0.7,
      through: 0.35,
    }),
    dream: () => ({
      ...day,
      way: -26,
      high: 13,
      from: 38,
      disc: c(0.985, 0.03, 330),
      wide: 6.5,
      glow: c(0.88, 0.09, 350),
      shine: 0.6,
      top: of(c(0.6, 0.125, 292), 0.6, 0.12, 0.35),
      mid: c(0.77, 0.112, 330),
      low: c(0.925, 0.075, 82),
      under: c(0.8, 0.09, 330),
      sun: c(0.95, 0.055, 40),
      power: 0.9,
      shade: 0.86,
      above: c(0.76, 0.1, 300),
      around: c(0.84, 0.075, 345),
      below: c(0.76, 0.08, 180),
      air: [0.7, 0.56, 0.44],
      rim: c(0.95, 0.075, 170),
      edge: 1.2,
      haze: [16, 130, 0.94],
      cloud: { lit: c(0.965, 0.045, 20), dim: c(0.74, 0.1, 305), much: 0.5 },
      water: { near: c(0.86, 0.09, 170), deep: c(0.58, 0.12, 290), foam: c(0.99, 0.02, 340) },
      stars: 0.55,
      lamps: 0.7,
      through: 1.2,
    }),
  };
  const it = all[name]();
  // The air of the file: less of it is a clear day, and more a mist.
  const k = Math.min(1, Math.max(0, sky.haze));
  it.haze = [it.haze[0] * (1.6 - 1.6 * k + 0.12), it.haze[1] * (1.9 * (1 - k) ** 2 + 0.12), it.haze[2]];
  return it;
}
