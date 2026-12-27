import type { LudoSeat, LudoView, MakaColor } from '@/data/api/play';

/**
 * Where everything lies on the board of Ludo. Pure. The rules are the server's
 * (engine/ludo.go); this only knows the shape of the board, in squares: fifteen
 * by fifteen, 0 0 at the top left, and a square's middle at a half.
 */

export const LUDO_HOME = -1;
/** The last square of the lap, before a colour turns into its own stretch. */
export const LUDO_LAP = 50;
export const LUDO_END = 56;
const TRACK = 52;
const QUARTER = 13;
/** In each quarter, the other square where nobody is sent home. */
const STAR = 8;

/** The four colours in the order they sit, with the shape each has at Maka: two people get two that nobody mixes up. */
export const LUDO_FORCES: readonly MakaColor[] = ['r', 'y', 'b', 'g'];

export type Point = { x: number; y: number };
/** One of someone's pieces, its middle, and how large it is to one square. */
export type LudoSpot = Point & { seat: number; color: number; piece: number; at: number; scale: number };

// The lap from where the near left corner comes out, as columns and rows.
const run = (n: number, at: (i: number) => [number, number]) => Array.from({ length: n }, (_, i) => at(i));
const LAP: readonly [number, number][] = [
  ...run(5, (i) => [6, 13 - i]),
  ...run(6, (i) => [5 - i, 8]),
  [0, 7],
  [0, 6],
];

/** A quarter turn of the board, clockwise, `n` times. */
function turn({ x, y }: Point, n: number): Point {
  let p = { x, y };
  for (let i = 0; i < n; i++) p = { x: 15 - p.y, y: p.x };
  return p;
}
const middle = ([col, row]: readonly [number, number]): Point => ({ x: col + 0.5, y: row + 0.5 });

/** Which corner a colour has when mine is the near left one: 0 mine, and on round the table. */
export const sideOf = (color: number, mine: number) => (color - mine + 4) % 4;

/** The middle of the square that is `at` steps from where this side comes out. */
export function cellOf(side: number, at: number): Point {
  if (at > LUDO_LAP) return turn(middle([7, 13 - (at - LUDO_LAP - 1)]), side);
  const i = (side * QUARTER + at) % TRACK;
  return turn(middle(LAP[i % QUARTER]), Math.floor(i / QUARTER));
}

/** What a corner holds: whoever's it is over their pieces. In squares from the corner's top left. */
export const HOME = { size: 6, face: { x: 0.4, y: 0.4, w: 5.2, h: 3.85 }, row: 5.05 };
/** The top left of a side's corner. */
export const cornerOf = (side: number): Point => [{ x: 0, y: 9 }, { x: 0, y: 0 }, { x: 9, y: 0 }, { x: 9, y: 9 }][side];

/** Where a side's `n` pieces wait to come out. */
export function homeSpots(side: number, n: number): Point[] {
  const { x, y } = cornerOf(side);
  return Array.from({ length: n }, (_, i) => ({ x: x + 3 + (i - (n - 1) / 2) * 1.3, y: y + HOME.row }));
}

/** Where a side's pieces lie once they are in: in its part of the roof. */
const endSpot = (side: number, i: number, n: number): Point => turn({ x: 7.5 + (i - (n - 1) / 2) * 0.58, y: 8.62 }, side);

/** How pieces that share a square stand in it: from its middle, and how large each is. */
const SHARED: Record<number, { scale: number; at: readonly (readonly [number, number])[] }> = {
  1: { scale: 1, at: [[0, 0]] },
  2: { scale: 0.74, at: [[-0.2, 0], [0.2, 0]] },
  3: { scale: 0.64, at: [[-0.22, 0.17], [0.22, 0.17], [0, -0.2]] },
  4: { scale: 0.6, at: [[-0.22, -0.21], [0.22, -0.21], [-0.22, 0.21], [0.22, 0.21]] },
};

/** Every piece on the board and where it lies. Whoever left has none. */
export function ludoSpots(seats: readonly LudoSeat[], mine: number): LudoSpot[] {
  const spots = seats.flatMap((s, seat) => {
    if (s.gone) return [];
    const side = sideOf(s.color, mine);
    const home = homeSpots(side, s.pieces.length);
    const ended = s.pieces.flatMap((at, piece) => (at === LUDO_END ? [piece] : []));
    return s.pieces.map((at, piece): LudoSpot => {
      const p = at === LUDO_HOME ? home[piece] : at === LUDO_END ? endSpot(side, ended.indexOf(piece), ended.length) : cellOf(side, at);
      return { ...p, seat, color: s.color, piece, at, scale: at === LUDO_END ? 0.6 : 1 };
    });
  });
  const crowd = new Map<string, LudoSpot[]>();
  for (const s of spots) {
    if (s.at < 0 || s.at === LUDO_END) continue;
    const square = `${s.x} ${s.y}`;
    crowd.set(square, [...(crowd.get(square) ?? []), s]);
  }
  for (const here of crowd.values()) {
    // More than four: they stand on each other, four places for all.
    const { scale, at } = SHARED[Math.min(4, here.length)];
    here.forEach((s, i) => {
      const [dx, dy] = at[i % at.length];
      Object.assign(s, { x: s.x + dx, y: s.y + dy, scale });
    });
  }
  return spots;
}

/** The squares a piece goes over, the last one included. Coming out is one step. */
export const walkOf = (side: number, from: number, to: number): Point[] =>
  from === LUDO_HOME
    ? [cellOf(side, 0)]
    : Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i + 1).map((at) => (at === LUDO_END ? endSpot(side, 0, 1) : cellOf(side, at)));

/** Where a piece would go with this die. */
export const goesTo = (at: number, die: number) => (at === LUDO_HOME ? 0 : at + die);

/** Who stands where this piece gets to, and goes home. Where a colour comes out, and on a star, nobody does. */
export function sentHome(seats: readonly LudoSeat[], seat: number, to: number): { by: string; piece: number; from: number }[] {
  const square = (color: number, at: number) => (at < 0 || at > LUDO_LAP ? -1 : (color * QUARTER + at) % TRACK);
  const here = square(seats[seat].color, to);
  if (here < 0 || here % QUARTER === 0 || here % QUARTER === STAR) return [];
  return seats.flatMap((s, i) => (i === seat || s.gone ? [] : s.pieces.flatMap((at, piece) => (square(s.color, at) === here ? [{ by: s.user_id, piece, from: at }] : []))));
}

/** How long the die takes to fall, and a piece to go over one square, in milliseconds. */
export const LUDO_FALLS = 1460;
export const LUDO_STEP = 125;
/** How long it takes to show what happened, until the piece is where it goes. */
export function ludoLasts({ kind, piece, from, to }: LudoView['event']): number {
  const steps = piece === undefined ? 0 : from === LUDO_HOME ? 1 : to - from;
  return (kind === 'roll' ? LUDO_FALLS : 0) + steps * LUDO_STEP;
}

/** The least a finger can be asked to hit, in points from the middle of a piece. */
const FINGER = 30;

/** What a finger was after: the nearest, when it is near enough. */
export function nearestPiece<T extends Point>(spots: readonly T[], at: Point, cell: number): T | undefined {
  const far = (s: T) => Math.hypot(s.x * cell - at.x, s.y * cell - at.y);
  const best = [...spots].sort((a, b) => far(a) - far(b))[0];
  return best && far(best) <= Math.max(FINGER, cell * 1.2) ? best : undefined;
}

/** The row under the board: what is going on, and the die. */
export const STATUS_LEAST = 64;
const STATUS_MOST = 104;
const EDGE = 8;

/** How large the board is, the row under it, and what both leave free under the board, for what floats over a table. At the end there is no row. */
export function ludoLayout(width: number, height: number, over = false): { size: number; status: number; foot: number } {
  const size = Math.max(0, Math.floor(Math.min(width - EDGE * 2, height - (over ? 0 : STATUS_LEAST))));
  const status = over ? 0 : Math.max(STATUS_LEAST, Math.min(STATUS_MOST, height - size));
  return { size, status, foot: status + Math.max(0, (height - size - status) / 2) };
}
