/**
 * A die thrown across the screen: where it is, how it lies and what is seen of
 * it at each moment of its way. All of it is numbers, for the UI thread to ask
 * at each frame, and none of it is luck: what falls is decided by the server
 * before it lands.
 */
export type Box = { left: number; right: number; top: number; bottom: number };
export type V3 = readonly [number, number, number];
type M3 = readonly [V3, V3, V3];

/** How high it flies between one wall and the next: less each time. */
const HOPS = [1, 0.85, 0.7, 0.55, 0.4] as const;

/** The corners of its way, from its place and back to it. `turn` says which way round. */
function corners({ left, right, top, bottom }: Box, turn: 1 | -1): [number, number][] {
  'worklet';
  const [near, far] = turn > 0 ? [right, left] : [left, right];
  return [[0, 0], [near, top * 0.36], [far * 0.15 + near * 0.1, top], [far, top * 0.52], [far * 0.3, bottom], [0, 0]];
}

/** Off its place, and how high over the table from 0 to 1, after so much of the way: 0 and 1 are both its place. */
export function dieAt(p: number, box: Box, turn: 1 | -1): { x: number; y: number; high: number } {
  'worklet';
  const way = corners(box, turn);
  const long = way.slice(1).map(([x, y], i) => Math.hypot(x - way[i][0], y - way[i][1]));
  let left = Math.max(0, Math.min(1, p)) * long.reduce((a, b) => a + b, 0);
  let i = 0;
  while (i < long.length - 1 && left > long[i]) left -= long[i++];
  const u = long[i] ? Math.min(1, left / long[i]) : 1;
  return { x: way[i][0] + (way[i + 1][0] - way[i][0]) * u, y: way[i][1] + (way[i + 1][1] - way[i][1]) * u, high: HOPS[i] * 4 * u * (1 - u) };
}

/** How much of the way is behind it each time it meets a wall. */
export function dieHits(box: Box, turn: 1 | -1): number[] {
  const way = corners(box, turn);
  const long = way.slice(1).map(([x, y], i) => Math.hypot(x - way[i][0], y - way[i][1]));
  const all = long.reduce((a, b) => a + b, 0) || 1;
  let sum = 0;
  return long.slice(0, -1).map((l) => (sum += l) / all);
}

const mul = (a: M3, b: M3): M3 => {
  'worklet';
  const of = (r: number, c: number) => a[r][0] * b[0][c] + a[r][1] * b[1][c] + a[r][2] * b[2][c];
  return [[of(0, 0), of(0, 1), of(0, 2)], [of(1, 0), of(1, 1), of(1, 2)], [of(2, 0), of(2, 1), of(2, 2)]];
};
const put = (m: M3, [x, y, z]: V3): V3 => {
  'worklet';
  return [m[0][0] * x + m[0][1] * y + m[0][2] * z, m[1][0] * x + m[1][1] * y + m[1][2] * z, m[2][0] * x + m[2][1] * y + m[2][2] * z];
};
/** Round a line through the middle. */
const about = ([x, y, z]: V3, angle: number): M3 => {
  'worklet';
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const k = 1 - c;
  return [
    [c + x * x * k, x * y * k - z * s, x * z * k + y * s],
    [y * x * k + z * s, c + y * y * k, y * z * k - x * s],
    [z * x * k - y * s, z * y * k + x * s, c + z * z * k],
  ];
};

const Q = Math.PI / 2;
/** How the whole die is turned for each number to face whoever looks. Opposite sides add up to seven. */
const SHOWS: Record<number, M3> = {
  1: about([1, 0, 0], 0), 6: about([0, 1, 0], 2 * Q), 2: about([1, 0, 0], Q), 5: about([1, 0, 0], -Q), 3: about([0, 1, 0], -Q), 4: about([0, 1, 0], Q),
};
const PIPS: Record<number, readonly (readonly [number, number])[]> = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};
/** Each side: which way it looks, and which way right and down are on it once it faces us. */
const SIDES = [1, 2, 3, 4, 5, 6].map((n) => {
  const m = SHOWS[n];
  // The turn undone: the rows of it are where each axis was.
  return { out: m[2], right: m[0], down: m[1], pips: PIPS[n], big: n === 1 ? 0.25 : 0.186 };
});

const A: V3 = [0.552, -0.752, 0.361];
const B: V3 = [0.905, 0.302, -0.302];
/** Whole turns over the way, round two lines at once, so that it never looks like a wheel. */
const TURNS = [4, 2.5] as const;
/** The side of a drawn corner that is straight: the rest is the round edge, which the outline makes. */
const FLAT = 0.74;
/** How much larger what is near is. */
const NEAR = 0.13;
const LIGHT: V3 = [-0.36, -0.62, 0.7];

/** Three sides at most are seen of a die: the outline of each, the most lit first, and all the pips. */
export type Seen = { sides: string[]; pips: string };

/** What is seen of it, `half` points from the middle to a side, with so much of the way still to go before it shows `value`. */
export function dieSeen(value: number, left: number, half: number): Seen {
  'worklet';
  const spin = mul(about(A, left * TURNS[0] * 2 * Math.PI), about(B, left * TURNS[1] * 2 * Math.PI));
  const m = mul(spin, SHOWS[value]);
  const at = ([x, y, z]: V3) => {
    const near = half / (1 - NEAR * z) * (1 - NEAR);
    return `${(x * near).toFixed(1)} ${(y * near).toFixed(1)}`;
  };
  const sides: { d: string; lit: number }[] = [];
  let pips = '';
  for (const s of SIDES) {
    const out = put(m, s.out);
    // Turned away, or so nearly that it is a line.
    if (out[2] <= NEAR + 0.02) continue;
    const [r, d] = [put(m, s.right), put(m, s.down)];
    const on = (u: number, v: number): V3 => [out[0] + r[0] * u + d[0] * v, out[1] + r[1] * u + d[1] * v, out[2] + r[2] * u + d[2] * v];
    sides.push({
      d: `M${at(on(-FLAT, -FLAT))}L${at(on(FLAT, -FLAT))}L${at(on(FLAT, FLAT))}L${at(on(-FLAT, FLAT))}Z`,
      lit: out[0] * LIGHT[0] + out[1] * LIGHT[1] + out[2] * LIGHT[2],
    });
    for (const [x, y] of s.pips) {
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * 2 * Math.PI;
        pips += `${k ? 'L' : 'M'}${at(on(x * 0.477 + Math.cos(a) * s.big, y * 0.477 + Math.sin(a) * s.big))}`;
      }
      pips += 'Z';
    }
  }
  return { sides: sides.sort((a, b) => b.lit - a.lit).map((s) => s.d), pips };
}
/** Of the half of the die, how wide its outline is, for its corners to be round. */
export const DIE_EDGE = (1 - FLAT) * 2;
