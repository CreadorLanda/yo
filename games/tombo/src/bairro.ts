import type { NewThing, V3 } from '@zwosocial/world';

/**
 * The first course, over the roofs of a bairro and across its street, as numbers: what stands where, and the way that somebody
 * goes who knows it. It runs along z, and the first roof is `HIGH` over the ground.
 */

/** The roofs that there are, by their names in `pieces.ts`: how wide, how long, and the paint of the walls. */
export const ROOFS = { largo: [15, 13, 0], meio: [15, 20, 1], curto: [15, 8, 2], baixo: [4.4, 4.4, 3], passo: [4.8, 4.4, 4], fim: [18, 17, 5] } as const;

/** Somewhere on the way. `wide`: how far to each side one may be. `jump`: from here one jumps. `clear`: whether one may go on now. `x`: where it is by then. */
export type Step = { at: V3; wide?: number; jump?: boolean; clear?: (time: number, x: number) => boolean; x?: (time: number) => number; /** There is as good a way on the other side. */ both?: boolean };

/** How high the roofs are. */
export const HIGH = 7;
const TAU = Math.PI * 2;

const things: NewThing[] = [];
const way: Step[] = [];
const put = (piece: string, at: V3, more: Partial<NewThing> = {}) => things.push({ piece, at: [at[0], at[1] + HIGH, at[2]], ...more });
const go = (x: number, y: number, z: number, more: Omit<Step, 'at'> = {}) => way.push({ at: [x, y + HIGH, z], ...more });
const roof = (name: keyof typeof ROOFS, x: number, y: number, z: number) => put(`my.${name}`, [x, y, z]);
/** A place to come back to, over the whole of a roof. */
const check = (n: number, y: number, z: number) => {
  put('gate.check', [0, y, z], { does: { check: false } });
  put('my.passagem', [0, y, z], { does: { check: { n } }, id: `check${n}`, ghost: true });
};
const part = (v: number) => ((v % 1) + 1) % 1;

// ---- where everybody begins
roof('largo', 0, 0, 0);
put('my.tanque', [-6.3, 0, -4.8]);
put('clothesline', [6, 0, -4.6], { turn: 90 });
go(0, 0, 4, { wide: 5 });
go(-3.4, 0, 6.1, { wide: 0.9, jump: true, both: true });

// ---- small roofs, left and right, each a little higher, and three metres between them
for (const s of [-1, 1]) {
  roof('baixo', s * 3.6, 0.3, 11.6);
  roof('baixo', s * 3.6, 1.1, 26.4);
}
roof('passo', 0, 0.7, 19);
go(-3.5, 0.3, 11.6, { wide: 0.6, both: true });
go(-2.5, 0.3, 13.5, { wide: 0.4, jump: true, both: true });
go(-0.8, 0.7, 19, { wide: 0.5, both: true });
go(1.6, 0.7, 20.9, { wide: 0.3, jump: true, both: true });
go(3, 1.1, 26.4, { wide: 0.6, both: true });
go(3, 1.1, 28.3, { wide: 0.5, jump: true, both: true });

// ---- three bars that go round, each the other way
export const BARS = [[-3.3, 35.4, 2.9], [3.3, 40.6, -2.6], [-3.3, 45.8, 2.7]] as const;
roof('meio', 0, 1.1, 41);
check(1, 1.1, 32.2);
BARS.forEach(([x, z, spin], i) => put('bar.spin', [x, 1.1, z], { id: `barra${i}`, does: { spin: { in: spin } } }));
/** Whether an arm of a bar is about to come over a place: a bar has two of them. */
export const arms = (time: number, at: readonly number[]) =>
  Math.abs(at[1] - HIGH - 1.1) < 0.5 &&
  BARS.some(([x, z, spin]) => {
    const far = Math.hypot(at[0] - x, at[2] - z);
    if (far > 3.9 || far < 0.6) return false;
    const a = Math.atan2(-(at[2] - z), at[0] - x) - (time / spin) * TAU;
    return Math.abs(part(a / Math.PI + 0.5) - 0.5) * Math.PI < 0.46;
  });
go(2.4, 1.1, 35.4, { wide: 0.8 });
go(-2.4, 1.1, 40.6, { wide: 0.8 });
go(2.4, 1.1, 45.8, { wide: 0.8 });
go(0, 1.1, 50.2, { wide: 0.4, jump: true });

// ---- boards over the yard, with hammers that swing
const BOARDS = 56;
for (let k = 0; k < 5; k++) put('pad.long', [0, 1.1, BOARDS + k * 5.2], { turn: 90, color: k % 2 ? 'sun' : 'coral' });
const HAMMERS = [58, 62.4, 66.8, 71.2].map((z, k) => ({ z, in: 2.3, late: k * 0.42 }));
HAMMERS.forEach(({ z, ...h }, k) => put('hammer', [0, 6.4, z], { id: `martelo${k}`, does: { swing: { angle: 60, ...h } } }));
/** The hammers come through the middle twice in each turn, and one waits for them beside. */
HAMMERS.forEach(({ z, in: long, late }) =>
  go(0, 1.1, z - 1.9, {
    wide: 0.25,
    clear: (time) => {
      const u = part((time - late) / long) % 0.5;
      return u > 0.05 && u < 0.2;
    },
  }),
);
go(0, 1.1, 78.6, { wide: 0.25, jump: true });

// ---- the street
const S = 85;
roof('curto', 0, 1.1, S);
check(2, 1.1, S - 1.8);
put('my.tanque', [6.2, 1.1, S + 2]);
go(0, 1.1, S + 3, { wide: 4 });
put('my.rua', [0, 0.4, S + 14.6]);
export const LANES = [{ z: S + 8.6, by: 1, in: 2.7 }, { z: S + 12.6, by: -1, in: 2.2 }, { z: S + 16.6, by: 1, in: 2.5 }, { z: S + 20.6, by: -1, in: 2.9 }];
const FAR = 46;
/** Where the cars of a lane are, along x. */
export const cars = (k: number, time: number): number[] => {
  const lane = LANES[k];
  return [0, 0.5].map((half) => lane.by * (part(time / lane.in / 2 + half + k * 0.17) * FAR - FAR / 2));
};
LANES.forEach((lane, k) =>
  [0, 0.5].forEach((half, i) =>
    put(k % 2 ? 'car.buggy' : 'car.candongueiro', [(-lane.by * FAR) / 2, 0.4, lane.z], {
      id: `carro${k}${i}`,
      turn: lane.by * 90,
      does: { rides: false, move: { by: [0, 0, FAR], in: lane.in * 2, way: 'loop', ease: 'even', late: -(half + k * 0.17) * lane.in * 2 } },
    }),
  ),
);
LANES.forEach((lane, k) =>
  go(0, 0.4, lane.z - 2.1, {
    wide: 5,
    clear: (time, x) => [0.05, 0.3, 0.6].every((soon) => cars(k, time + soon).every((c) => Math.abs(c - x) > (k % 2 ? 2.6 : 3.3))),
  }),
);
go(0, 0.4, S + 23.6, { wide: 4, jump: true });

// ---- boards that go from side to side over nothing
const G = S + 31;
roof('curto', 0, 0.8, G);
check(3, 0.8, G - 1.8);
const RAFTS = [0, 1, 2].map((k) => ({ z: G + 7.6 + k * 5, by: k % 2 ? -1 : 1, in: 2.6 - k * 0.2 }));
RAFTS.forEach(({ z, by, in: long }, k) => put('pad.square', [-by * 3.6, 0.8, z], { id: `jangada${k}`, does: { move: { by: [by * 7.2, 0, 0], in: long, wait: 0.2 } } }));
/** Where a raft is, along x, as `gone` of the kit works it out: there and back, softly, with a rest at each end. */
const raft = (k: number) => (time: number) => {
  const { by, in: long } = RAFTS[k],
    lap = (long + 0.2) * 2,
    u = part(time / lap) * lap,
    p = u < long ? u / long : u < long + 0.2 ? 1 : u < 2 * long + 0.2 ? 1 - (u - long - 0.2) / long : 0;
  return -by * 3.6 * Math.cos(Math.PI * p);
};
go(0, 0.8, G + 3.4, { wide: 0.2, jump: true, x: (t) => raft(0)(t + 0.62), clear: (t) => Math.abs(raft(0)(t + 0.62) - raft(0)(t + 0.2)) < 0.8 });
RAFTS.forEach(({ z }, k) => {
  go(0, 0.8, z, { wide: 0.1, x: raft(k) });
  const next = k < 2 ? raft(k + 1) : () => 0;
  go(0, 0.8, z + 0.95, { wide: 0.1, jump: true, x: raft(k), clear: (t) => Math.abs(raft(k)(t) - next(t + 0.6)) < 1.9 });
});

// ---- tin that nobody nailed
const T = G + 25.6;
roof('curto', 0, 0.8, T);
check(4, 0.8, T - 1.8);
go(0, 0.8, T + 3.1, { wide: 3, jump: true });
const ROWS = 5;
for (let r = 0; r < ROWS; r++) for (const x of [-3.2, 0, 3.2]) if ((r + (x ? 1 : 0)) % 2 === 0 || r % 2 === 0) put('my.chapa', [x, 0.8 + r * 0.25, T + 7.3 + r * 3.9], { does: { crumble: { after: 0.5, back: 3.5 } } });
for (let r = 0; r < ROWS; r++) {
  const y = 0.8 + r * 0.25,
    x = r % 2 ? 3.2 * (r === 1 ? 1 : -1) : 0;
  go(x, y, T + 7.3 + r * 3.9, { wide: 0.4 });
  go(x * 0.75, y, T + 8.2 + r * 3.9, { wide: 0.3, jump: true });
}

// ---- up, and home
const U = T + 31.4;
roof('curto', 0, 1.8, U);
check(5, 1.8, U - 2);
for (const x of [-4.2, 0, 4.2]) put('pad.spring', [x, 1.8, U + 2.4], { does: { bounce: { high: 5.4 } } });
go(0, 1.8, U + 0.2, { wide: 0.5 });
go(0, 2.7, U + 2.4, { wide: 0.4 });
roof('fim', 0, 5.4, U + 14.6);
put('gate.finish', [0, 5.4, U + 15.6], { id: 'meta', size: 1.25 });
put('bunting', [0, 9.9, U + 9], { size: 2 });
for (const s of [-1, 1]) put('speaker', [s * 7.4, 5.4, U + 19.6], { turn: 180 }), put('drum', [s * 5.8, 5.4, U + 20.2]);
go(0, 5.4, U + 8.6, { wide: 2 });
go(0, 5.4, U + 16.6, { wide: 1.4 });
export const END = U + 15.6;

// ---- the final: three floors of loose tin, one over the other, and whoever is left on them has won
export const ARENA = { at: [84, HIGH + 14, 74] as V3, side: 9, each: 2.55, floors: 3, down: 4.2 };
/** The sheets of a floor, by where they are: `folha044` is the middle one of the highest. */
export const sheetAt = (floor: number, i: number, j: number) => `folha${floor}${i}${j}`;
for (let f = 0; f < ARENA.floors; f++)
  for (let i = 0; i < ARENA.side; i++)
    for (let j = 0; j < ARENA.side; j++) {
      const [x, z] = [(i - (ARENA.side - 1) / 2) * ARENA.each, (j - (ARENA.side - 1) / 2) * ARENA.each];
      // Round: at the corners there is nothing.
      if (Math.hypot(x, z) > ARENA.each * (ARENA.side / 2 + 0.2)) continue;
      put('my.chapa', [ARENA.at[0] + x, ARENA.at[1] - HIGH - f * ARENA.down, ARENA.at[2] + z], { id: sheetAt(f, i, j), color: 'sea', does: { crumble: { after: 0.75, back: 90 } } });
    }
/** Where each one waits for the final to begin: up there, until what they stand on is gone. */
export const WAITS = Array.from({ length: 8 }, (_, k): V3 => {
  const a = (k / 8) * TAU;
  return [ARENA.at[0] + Math.sin(a) * 7, ARENA.at[1] + 2.4, ARENA.at[2] + Math.cos(a) * 7];
});
WAITS.forEach(([x, y, z], k) => put('pad.round', [x, y - HIGH, z], { id: `espera${k}`, color: 'sun', size: 0.8 }));
/** Below the last floor by this much, and one is out. */
export const LOST = ARENA.at[1] - (ARENA.floors - 1) * ARENA.down - 2.6;

// ---- the bairro around it, which nobody gets to: lower roofs, trees, and what is between them
let seed = 20;
const luck = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0), seed / 4294967296);
const HOUSES = ['baixo', 'passo', 'curto', 'baixo'] as const;
const GREEN = ['tree.mango', 'tree.palm', 'tree.mango', 'tree.acacia', 'tree.palm'];
for (const s of [-1, 1])
  for (let row = 0; row < 3; row++)
    for (let k = 0; k < 16; k++) {
      const z = -12 + k * 13.5 + luck() * 4;
      const x = s * (17 + row * 13 + luck() * 4 );
      // The street goes through between them.
      if (Math.abs(z - S - 14.6) < 14) continue;
      if (luck() < 0.72) {
        put(`my.${HOUSES[Math.floor(luck() * 4)]}`, [x, -4.1 + luck() * 1.3 + row * 0.25, z], { turn: luck() < 0.5 ? 90 : 0 });
        if (luck() < 0.35) put(GREEN[Math.floor(luck() * 5)], [x + s * 6.5, -HIGH, z + 5], { turn: luck() * 360, size: 0.8 + luck() * 0.4 });
      } else put(GREEN[Math.floor(luck() * 5)], [x, -HIGH, z], { turn: luck() * 360, size: 0.95 + luck() * 0.5 });
    }
for (let k = 0; k < 9; k++) if (Math.abs(4 + k * 22.5 - S - 14.6) > 12) put('post.wires', [-11.6, -HIGH, 4 + k * 22.5], { size: 1.5 });
for (const [x, z] of [[-9, 22], [9.5, 48], [-10, 68], [9, G + 12], [-9, T + 14]]) put('clothesline', [x, -HIGH, z], { turn: 70 });

/** The ground, square by square, as a world file has it: red earth, with dry grass where nobody walks. */
export function earth(cells: number): string {
  let out = '';
  for (let j = 0; j <= cells; j++)
    for (let i = 0; i <= cells; i++) {
      const wild = Math.sin(i * 1.7 + j * 0.6) + Math.sin(i * 0.5 - j * 1.9) + Math.max(0, Math.abs(i - cells / 2) - 9) * 0.35;
      out += String.fromCharCode(wild > 1.9 ? 1 : wild > 1.2 ? 4 : 3);
    }
  return btoa(out);
}

export const THINGS: readonly NewThing[] = things;
export const WAY: readonly Step[] = way;
/** Nobody comes back from below this. */
export const BELOW = HIGH - 3.4;
