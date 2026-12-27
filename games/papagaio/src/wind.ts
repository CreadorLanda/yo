// The wind of a flight: the same seed gives the same wind to everyone, so two
// people can fly it hours apart and be compared.

/** Units of the world: the screen is 390 across, whatever the phone. */
export const WIDE = 390;
/** World units in a metre of height. */
export const METRE = 7;

export function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ramp = (v: number, a: number, b: number) => Math.min(1, Math.max(0, (v - a) / (b - a)));
const ease = (t: number) => t * t * (3 - 2 * t);

export type Bow = { m: number; x: number; id: number };
export type Wind = {
  seed: number;
  /** Where the middle of the wind is at a height in metres. */
  middle: (m: number) => number;
  /** Half its width. */
  half: (m: number) => number;
  /** How fast it lifts, in metres a second. */
  lift: (m: number) => number;
  /** The nth bow blowing in it. */
  bow: (n: number) => Bow;
};

export function makeWind(seed: number): Wind {
  const r = random(seed);
  const p = [r(), r(), r()].map((v) => v * Math.PI * 2);
  const l = [140 + r() * 24, 74 + r() * 12, 41 + r() * 6];
  const w = [0.78, 0.18, 0.04];
  // The three waves start where they cancel out, so every flight starts straight up.
  const at0 = w.reduce((s, v, i) => s + v * Math.sin(p[i]), 0);
  const swing = (m: number) => 74 * ease(ramp(m, 14, 120)) + 54 * ease(ramp(m, 110, 620)) + 14 * ease(ramp(m, 620, 2000));
  const middle = (m: number) => {
    const s = w.reduce((t, v, i) => t + v * Math.sin((m / l[i]) * Math.PI * 2 * (i ? 1 : 0.72) + p[i]), 0);
    return WIDE / 2 + swing(m) * (s - at0 * (1 - ease(ramp(m, 0, 140))));
  };
  // Wide enough for the first ten seconds of somebody who never flew, and then no more than what it takes.
  const half = (m: number) => 80 - 20 * ease(ramp(m, 60, 480)) - 19 * ease(ramp(m, 480, 1900)) - 8 * ease(ramp(m, 1900, 4500));
  return {
    seed,
    middle,
    half,
    lift: (m) => 26 + 14 * ease(ramp(m, 0, 600)) + 14 * ease(ramp(m, 600, 2100)) + 10 * ease(ramp(m, 2100, 4500)),
    bow: (n) => {
      const q = random((seed ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0);
      const m = 58 + n * 46 + q() * 22;
      const side = q() * 2 - 1;
      return { m, x: middle(m) + side * 0.66 * half(m), id: n };
    },
  };
}
