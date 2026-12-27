import type { NewThing, V3 } from '@zwosocial/world';

/**
 * The first course, over the roofs of a bairro and across its street, as numbers: what stands where, and the way that somebody
 * goes who knows it. It runs along z, and the first roof is `HIGH` over the ground.
 */

/** The roofs that there are, by their names in `pieces.ts`: how wide, how long, and the paint of the walls. */
export const ROOFS = { largo: [15, 13, 0], meio: [15, 15, 1], curto: [15, 8, 2], baixo: [5.2, 5, 3], passo: [6.4, 5, 4], fim: [18, 17, 5] } as const;

/** Somewhere on the way. `wide`: how far to each side one may be. `jump`: from here one jumps. `clear`: whether one may go on now. */
export type Step = { at: V3; wide?: number; jump?: boolean; high?: number; clear?: (time: number, x: number) => boolean };

/** How high the roofs are. */
export const HIGH = 7;

const things: NewThing[] = [];
const way: Step[] = [];
const put = (piece: string, at: V3, more: Partial<NewThing> = {}) => things.push({ piece, at: [at[0], at[1] + HIGH, at[2]], ...more });
const go = (x: number, y: number, z: number, more: Omit<Step, 'at'> = {}) => way.push({ at: [x, y + HIGH, z], ...more });
const roof = (name: keyof typeof ROOFS, x: number, y: number, z: number) => put(`my.${name}`, [x, y, z]);
/** A place to come back to, over the whole of a roof. */
const check = (n: number, y: number, z: number) => put('gate.check', [0, y, z], { does: { check: { n } }, id: `check${n}` });

// ---- where everybody begins
roof('largo', 0, 0, 0);
put('my.tanque', [-6.3, 0, -4.8]);
put('clothesline', [6, 0, -4.6], { turn: 90 });
go(0, 0, 4, { wide: 5 });
go(0, 0, 6.1, { wide: 3.6, jump: true });

// ---- small roofs, left and right, each a little higher
for (const s of [-1, 1]) {
  roof('baixo', s * 3.6, 0.3, 11.4);
  roof('baixo', s * 3.6, 0.9, 26.4);
}
roof('passo', 0, 0.6, 18.9);
go(-3.6, 0.3, 11.4, { wide: 1 });
go(-2.6, 0.3, 13.5, { wide: 0.5, jump: true });
go(-0.4, 0.6, 18.9, { wide: 0.7 });
go(1.6, 0.6, 21, { wide: 0.5, jump: true });
go(3.6, 0.9, 26.4, { wide: 0.8 });
go(3, 0.9, 28.5, { wide: 0.6, jump: true });

// ---- two bars that go round
const BARS = [[-3.4, 34.6, 4.2], [3.4, 40.4, -3.6]] as const;
roof('meio', 0, 0.9, 38.8);
check(1, 0.9, 32.4);
BARS.forEach(([x, z, spin], i) => put('bar.spin', [x, 0.9, z], { id: `barra${i}`, does: { spin: { in: spin } } }));
/** Whether an arm of the bar is about to come over a place: a bar has two of them. */
const swept = (k: number, time: number, x: number, z: number) => {
  const [bx, bz, spin] = BARS[k];
  const a = Math.atan2(-(z - bz), x - bx) - (time / spin) * Math.PI * 2;
  const near = Math.abs(((((a / Math.PI) % 1) + 1.5) % 1) - 0.5) * Math.PI;
  return near < 0.42;
};
export const arms = (time: number, at: readonly number[]) => BARS.some(([x, z], k) => Math.hypot(at[0] - x, at[2] - z) < 3.9 && swept(k, time, at[0], at[2]) && Math.hypot(at[0] - x, at[2] - z) > 0.6);
go(1.6, 0.9, 34.6, { wide: 1 });
go(-1.8, 0.9, 40.4, { wide: 1 });
go(0, 0.9, 45.3, { wide: 0.5, jump: true });

// ---- boards over the yard, with hammers that swing
for (let k = 0; k < 4; k++) put('pad.long', [0, 0.9, 50.6 + k * 5.3], { turn: 90, color: k % 2 ? 'sun' : 'coral' });
const HAMMERS = [53.2, 58.4, 63.6];
HAMMERS.forEach((z, k) => put('hammer', [0, 6.2, z], { id: `martelo${k}`, does: { swing: { angle: 58, in: 2.8, late: k * 0.7 } } }));
/** The hammers come through the middle twice in each turn, and one waits for them beside. */
const waits = (k: number) => (time: number) => {
  const u = (((time - k * 0.7) / 2.8) % 1 + 1) % 1;
  // It is at the side from .12 to .38 and from .62 to .88 of its way.
  const v = u % 0.5;
  return v > 0.06 && v < 0.24;
};
HAMMERS.forEach((z, k) => go(0, 0.9, z - 2.3, { wide: 0.35, clear: waits(k) }));
go(0, 0.9, 68.3, { wide: 0.3, jump: true });

// ---- the street
roof('curto', 0, 0.9, 74.6);
check(2, 0.9, 73);
put('my.tanque', [6.2, 0.9, 76.6]);
go(0, 0.9, 77.6, { wide: 4 });
put('my.rua', [0, 0.2, 89.2]);
export const LANES = [{ z: 84.4, by: 1, in: 3.4 }, { z: 89.2, by: -1, in: 2.9 }, { z: 94, by: 1, in: 3.9 }];
/** Where the cars of a lane are, along x. */
export const cars = (k: number, time: number): number[] => {
  const lane = LANES[k];
  return [0, 0.5].map((half) => lane.by * (((((time / lane.in / 2 + half) % 1) + 1) % 1) * 44 - 22));
};
LANES.forEach((lane, k) =>
  [0, 0.5].forEach((half, i) =>
    put(k === 1 ? 'car.buggy' : 'car.candongueiro', [-lane.by * 22, 0.2, lane.z], {
      id: `carro${k}${i}`,
      turn: lane.by * 90,
      does: { rides: false, move: { by: [0, 0, 44], in: lane.in * 2, way: 'loop', ease: 'even', late: -half * lane.in * 2 } },
    }),
  ),
);
LANES.forEach((lane, k) =>
  go(0, 0.2, lane.z - 2.5, {
    wide: 5,
    clear: (time, x) => [0, 0.35, 0.7].every((soon) => cars(k, time + soon).every((c) => Math.abs(c - x) > 3.4)),
  }),
);
go(0, 0.2, 97.6, { wide: 5, jump: true });

// ---- tin that nobody nailed
roof('curto', 0, 0.6, 104.8);
check(3, 0.6, 103.2);
go(0, 0.6, 107.9, { wide: 3, jump: true });
for (let r = 0; r < 4; r++) for (const x of [-3.1, 0, 3.1]) if ((r + x) % 2 !== 1 || r % 2) put('my.chapa', [x, 0.6 + r * 0.25, 112 + r * 3.7], { does: { crumble: { after: 0.75, back: 3.5 } } });
for (let r = 0; r < 4; r++) go([0, 3.1, 0, -3.1][r], 0.6 + r * 0.25, 112 + r * 3.7, { wide: 0.5 }), go([1, 2.2, -1, -2.6][r], 0.6 + r * 0.25, 112.9 + r * 3.7, { wide: 0.4, jump: true });

// ---- up, and home
roof('curto', 0, 1.3, 130.4);
check(4, 1.3, 128.4);
for (const x of [-4.2, 0, 4.2]) put('pad.spring', [x, 1.3, 132.8], { does: { bounce: { high: 5.4 } } });
go(0, 1.3, 130.6, { wide: 0.5 });
go(0, 2.2, 132.8, { wide: 0.4 });
roof('fim', 0, 4.9, 145);
put('gate.finish', [0, 4.9, 146], { id: 'meta', size: 1.25 });
put('bunting', [0, 9.4, 139.4], { size: 2 });
for (const s of [-1, 1]) put('speaker', [s * 7.4, 4.9, 150], { turn: 180 }), put('drum', [s * 5.8, 4.9, 150.6]);
go(0, 4.9, 139, { wide: 2 });
go(0, 4.9, 147, { wide: 1.4 });

// ---- the bairro around it, which nobody gets to: lower roofs, trees, and what is between them
let seed = 20;
const luck = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0), seed / 4294967296);
const HOUSES = ['baixo', 'passo', 'curto', 'baixo'] as const;
const GREEN = ['tree.mango', 'tree.palm', 'tree.mango', 'tree.acacia', 'tree.palm'];
for (const s of [-1, 1])
  for (let row = 0; row < 3; row++)
    for (let k = 0; k < 13; k++) {
      const z = -12 + k * 13.5 + luck() * 4;
      const x = s * (17 + row * 13 + luck() * 4);
      // The street goes through between them.
      if (Math.abs(z - 89) < 13) continue;
      if (luck() < 0.72) {
        put(`my.${HOUSES[Math.floor(luck() * 4)]}`, [x, -4.1 + luck() * 1.3 + row * 0.25, z], { turn: luck() < 0.5 ? 90 : 0 });
        if (luck() < 0.35) put(GREEN[Math.floor(luck() * 5)], [x + s * 6.5, -HIGH, z + 5], { turn: luck() * 360, size: 0.8 + luck() * 0.4 });
      } else put(GREEN[Math.floor(luck() * 5)], [x, -HIGH, z], { turn: luck() * 360, size: 0.95 + luck() * 0.5 });
    }
for (let k = 0; k < 7; k++) put('post.wires', [-11.6, -HIGH, 4 + k * 22.5], { size: 1.5 });
for (const [x, z] of [[-9, 22], [9.5, 48], [-10, 60], [9, 113], [-9, 124]]) put('clothesline', [x, -HIGH, z], { turn: 70 });

export const THINGS: readonly NewThing[] = things;
export const WAY: readonly Step[] = way;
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

export const START: V3 = [0, HIGH, -1.6];
export const END = 146;
/** Nobody comes back from below this. */
export const BELOW = HIGH - 3.4;
