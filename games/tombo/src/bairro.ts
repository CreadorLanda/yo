import type { NewThing, V3 } from '@zwosocial/world';

/**
 * The first course, over the roofs of a bairro and across its street, as numbers: what stands where, and the way that somebody
 * goes who knows it. It runs along z, and the first roof is `HIGH` over the ground.
 * Here it begins at 0, and in the world it is `FROM` further back, so that the land lies all around it.
 */

/** The roofs that there are, by their names in `pieces.ts`: how wide, how long, and the paint of the walls. */
export const ROOFS = { largo: [15, 13, 0], meio: [15, 20, 1], curto: [15, 8, 2], baixo: [4.4, 4.4, 3], passo: [4.8, 4.4, 4], fim: [18, 17, 5] } as const;

/** Somewhere on the way. `wide`: how far to each side one may be. `jump`: from here one jumps. `clear`: whether one may go on now. `x`: where it is by then. */
export type Step = { at: V3; wide?: number; jump?: boolean; clear?: (time: number, x: number) => boolean; x?: (time: number) => number; /** There is as good a way on the other side. */ both?: boolean };

/** How high the roofs are. */
export const HIGH = 7;
export const FROM = -90;
const TAU = Math.PI * 2;

const things: NewThing[] = [];
const way: Step[] = [];
const put = (piece: string, at: V3, more: Partial<NewThing> = {}) => things.push({ piece, at: [at[0], at[1] + HIGH, at[2] + FROM], ...more });
const go = (x: number, y: number, z: number, more: Omit<Step, 'at'> = {}) => way.push({ at: [x, y + HIGH, z + FROM], ...more });
/** Each house of the way has a colour of its own, and never that of the one before. */
const COATS = ['#4FA3A5', '#E9B44C', '#D9694A', '#E8DCC4', '#7FB685', '#6C8EBF', '#E3A6A1'];
let coat = 0;
const roof = (name: keyof typeof ROOFS, x: number, y: number, z: number) => put(`my.${name}`, [x, y, z], { color: COATS[coat++ % COATS.length] });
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
  BARS.some(([x, along, spin]) => {
    const z = along + FROM;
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
for (const s of [-1, 1]) {
  put('my.viaduto', [s * 26, 0.4, S + 14.6]);
  put('my.viaduto', [s * 52, 0.4, S + 14.6]);
  put('my.torre', [s * 66, 0.4, S + 14.6], { color: s < 0 ? '#E8C9A0' : '#C9D6CF' });
}
export const LANES = [{ z: S + 8.6, by: 1, in: 2.7 }, { z: S + 12.6, by: -1, in: 2.2 }, { z: S + 16.6, by: 1, in: 2.5 }, { z: S + 20.6, by: -1, in: 2.9 }];
/** They come from inside one building and go into the other, one every 23 metres. */
const FAR = 138,
  EACH = 23,
  MANY = FAR / EACH;
/** Where the cars of a lane are, along x. */
export const cars = (k: number, time: number): number[] => {
  const lane = LANES[k];
  return Array.from({ length: MANY }, (_, i) => lane.by * (part((time / lane.in / MANY) + i / MANY + k * 0.17) * FAR - FAR / 2));
};
LANES.forEach((lane, k) =>
  Array.from({ length: MANY }, (_, i) =>
    put(k % 2 ? 'car.buggy' : 'car.candongueiro', [(-lane.by * FAR) / 2, 0.4, lane.z], {
      id: `carro${k}${i}`,
      turn: lane.by * 90,
      does: { rides: false, move: { by: [0, 0, FAR], in: lane.in * MANY, way: 'loop', ease: 'even', late: -(i / MANY + k * 0.17) * lane.in * MANY } },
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
export const END = U + 15.6 + FROM;

// ---- the final: three floors of loose tin, one over the other, and whoever is left on them has won
export const ARENA = { at: [84, HIGH + 14, 50 + FROM] as V3, side: 9, each: 2.55, floors: 3, down: 4.2 };
/** The sheets of a floor, by where they are: `folha044` is the middle one of the highest. */
export const sheetAt = (floor: number, i: number, j: number) => `folha${floor}${i}${j}`;
for (let f = 0; f < ARENA.floors; f++)
  for (let i = 0; i < ARENA.side; i++)
    for (let j = 0; j < ARENA.side; j++) {
      const [x, z] = [(i - (ARENA.side - 1) / 2) * ARENA.each, (j - (ARENA.side - 1) / 2) * ARENA.each];
      // Round: at the corners there is nothing.
      if (Math.hypot(x, z) > ARENA.each * (ARENA.side / 2 + 0.2)) continue;
      put('my.chapa', [ARENA.at[0] + x, ARENA.at[1] - HIGH - f * ARENA.down, ARENA.at[2] + z - FROM], { id: sheetAt(f, i, j), color: ['sun', 'coral', 'sea'][f], does: { crumble: { after: 0.75, back: 90 } } });
    }
/** Where each one waits for the final to begin: up there, until what they stand on is gone. */
export const WAITS = Array.from({ length: 8 }, (_, k): V3 => {
  const a = (k / 8) * TAU;
  return [ARENA.at[0] + Math.sin(a) * 7, ARENA.at[1] + 2.4, ARENA.at[2] + Math.cos(a) * 7];
});
WAITS.forEach(([x, y, z], k) => put('pad.round', [x, y - HIGH, z - FROM], { id: `espera${k}`, color: 'sun', size: 0.8 }));
/** Below the last floor by this much, and one is out. */
export const LOST = ARENA.at[1] - (ARENA.floors - 1) * ARENA.down - 2.6;

// ---- the bairro around it, which nobody gets to: streets of earth with their houses, yards, trees, and people's things

let seed = 20;
const luck = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0), seed / 4294967296);
const one = <T>(of: readonly T[]): T => of[Math.floor(luck() * of.length)];
/** On the ground, in the measures of the world. */
const down = (piece: string, x: number, z: number, more: Partial<NewThing> = {}) => things.push({ piece, at: [x, 0, z], ...more });
const PAINTS = ['#E9B44C', '#D9694A', '#4FA3A5', '#7FB685', '#E8DCC4', '#C97B63', '#6C8EBF', '#E3A6A1', '#F0E2B6', '#8FB9AA'];
const STREET = S + 14.6 + FROM;
/** The streets along z, and those across. */
const LONGWAYS = [-103, -71, -39, 39, 71, 103] as const,
  ACROSS = [-128, -78, -34, 40, 84, 126] as const;
const pitch = (x: number, z: number, more = 0) => Math.abs(x - ARENA.at[0]) < 25 + more && Math.abs(z - ARENA.at[2]) < 23 + more;
const free = (x: number, z: number, r = 0) => Math.abs(z - STREET) > 14 + r && !(Math.abs(x) < 13 + r && z > -104 && z < 108) && !pitch(x, z, r);
for (const road of LONGWAYS)
  for (const s of [-1, 1])
    for (let z = -140; z < 142; z += 10.5) {
      const x = road + s * (7.6 + luck() * 1.2),
        at = z + luck() * 2;
      if (!free(x, at, 4) || ACROSS.some((a) => Math.abs(a - at) < 7)) continue;
      const face = s > 0 ? -90 : 90,
        what = luck();
      if (what < 0.62) {
        down(`my.casa${Math.floor(luck() * 3)}`, x, at, { turn: face, color: one(PAINTS) });
        if (luck() < 0.3) down('my.tanque', x + s * 5.4, at + 2.5);
        if (luck() < 0.4) down('clothesline', x + s * 6.6, at - 1, { turn: luck() * 40 });
      } else if (what < 0.72) down('my.cantina', x - s * 1.6, at, { turn: face, color: one(['coral', 'sea', 'leaf', 'sun']) });
      else if (what < 0.82) down('my.predio', x + s * 2, at, { turn: face, color: one(PAINTS) });
      else {
        down(one(['tree.mango', 'tree.mango', 'tree.palm', 'tree.acacia']), x + s * 1.5, at, { turn: luck() * 360, size: 0.95 + luck() * 0.45 });
        down('my.muro', x - s * 3.4, at, { turn: 90 });
      }
      // What is left at the side of the street.
      const p = luck();
      if (p < 0.12) down('barrel', x - s * 5, at + 4), down('barrel', x - s * 5.2, at + 5);
      else if (p < 0.2) down('tires', x - s * 5, at + 4.4);
      else if (p < 0.3) down('umbrella.sun', x - s * 5.2, at + 4.6), down('table', x - s * 5.2, at + 4.6), down('chair', x - s * 5.2, at + 3.4), down('chair', x - s * 4.4, at + 5.4, { turn: 150 });
      else if (p < 0.38) down('stall', x - s * 4.9, at + 4.8, { turn: face });
      else if (p < 0.46) down(one(['car.candongueiro', 'moto.kupapata', 'car.buggy']), road + s * 2.6, at + 3, { turn: s * 4, does: { rides: false } });
      else if (p < 0.5) down('bunting', road, at + 5, { size: 1.6 });
    }
for (const x of [-34.6, 34.6]) for (let z = -132; z < 140; z += 24) if (free(x, z)) down('post.wires', x, z, { size: 1.35 });
// Beside the course: trees that come up to the roofs, and yards.
for (const s of [-1, 1])
  for (let z = -104; z < 108; z += 8.5) {
    const x = s * (15.5 + luck() * 8),
      p = luck();
    if (Math.abs(z - STREET) < 14 || pitch(x, z)) continue;
    if (p < 0.3) down(one(['tree.palm', 'tree.mango', 'tree.palm', 'tree.acacia']), x, z, { turn: luck() * 360, size: 1.1 + luck() * 0.5 });
    else if (p < 0.55) down(`my.casa${Math.floor(luck() * 3)}`, s * (18 + luck() * 4), z, { turn: one([0, 180, s * -90]), color: one(PAINTS) });
    else if (p < 0.65) down('my.muro', x, z, { turn: 90 }), down('bush.flower', x + s * 2, z + 1);
    else if (p < 0.74) down('clothesline', x, z, { turn: 80 });
    else if (p < 0.82) down('drum', x, z), down('chair', x + 1.2, z + 0.4, { turn: 200 }), down('chair', x - 1.1, z + 0.6, { turn: 130 });
  }
for (const [x, z, size] of [[-52, 12, 1.5], [54, -112, 1.3], [-118, -40, 1.6], [22, 118, 1.35]]) down('tree.baobab', x, z, { size, turn: x * 7 });
// The final is over the pitch where they play ball.
down('my.campo', ARENA.at[0], ARENA.at[2]);
down('my.mastros', ARENA.at[0], ARENA.at[2]);
for (const s of [-1, 1]) down('goal', ARENA.at[0] + s * 17, ARENA.at[2], { turn: s * -90 });
for (const [x, z, k] of [[-14, -30, 0], [16, 24, 1], [-20, 66, 2], [44, 10, 3]]) things.push({ piece: 'kite', at: [x, 24 + k * 2, z], size: 1.6, does: { move: { by: [5, 2.5, 3], in: 5 + k } } });

/** The ground, square by square, as a world file has it: red earth, streets that wheels have packed, and grass where nobody walks. */
export function earth(cells: number, side: number): string {
  let out = '';
  for (let j = 0; j <= cells; j++)
    for (let i = 0; i <= cells; i++) {
      const [x, z] = [(i / cells - 0.5) * side, (j / cells - 0.5) * side];
      const road = Math.min(...LONGWAYS.map((r) => Math.abs(x - r + 1.2 * Math.sin(z * 0.07 + r))), ...ACROSS.map((r) => Math.abs(z - r + 1.2 * Math.sin(x * 0.06 + r))));
      const wild = Math.sin(x * 0.31 + z * 0.17) + Math.sin(x * 0.13 - z * 0.29) + Math.sin(x * 0.7 + 2) * Math.sin(z * 0.6) + Math.max(0, Math.hypot(x, z) - 118) * 0.05;
      out += String.fromCharCode(road < 3 ? 6 : road < 4.4 ? 4 : pitch(x, z, -3) ? 3 : wild > 2.35 ? 0 : wild > 1.5 ? 1 : wild < -1.5 ? 4 : 3);
    }
  return btoa(out);
}

export const THINGS: readonly NewThing[] = things;
export const WAY: readonly Step[] = way;
/** Nobody comes back from below this. */
export const BELOW = HIGH - 3.4;
