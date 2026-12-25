import { expect, test } from 'bun:test';

import type { LudoSeat } from '../data/api/play';
import { cellOf, homeSpots, LUDO_END, ludoLayout, ludoSpots, nearestPiece, sideOf, STATUS_LEAST, walkOf } from '../data/play-ludo';

const LAP = Array.from({ length: 52 }, (_, i) => cellOf(0, i));
const key = (p: { x: number; y: number }) => `${p.x} ${p.y}`;
const seat = (color: number, pieces: number[]): LudoSeat => ({ user_id: `p${color}`, color, pieces, place: 0, gone: false });

test('the lap is fifty-two squares, each beside the one before, and it closes', () => {
  // My colour turns home before the last of them, which is only for the others.
  const lap = [...LAP.slice(0, 51), cellOf(1, 38)];
  expect(new Set(lap.map(key)).size).toBe(52);
  lap.forEach((p, i) => {
    const q = lap[(i + 1) % 52];
    expect(Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y)), `${i}`).toBe(1);
  });
  // None is in a corner, where people are, or in the middle.
  for (const p of lap) {
    const [col, row] = [Math.floor(p.x), Math.floor(p.y)];
    expect((col >= 6 && col <= 8) !== (row >= 6 && row <= 8)).toBe(true);
  }
});

test('each colour comes out a quarter further round, and turns home on its own stretch', () => {
  for (const side of [1, 2, 3]) for (const at of [0, 8, 11]) expect(cellOf(side, at)).toEqual(cellOf(0, side * 13 + at));
  expect([51, 52, 53, 54, 55].map((at) => key(cellOf(0, at)))).toEqual(['7.5 13.5', '7.5 12.5', '7.5 11.5', '7.5 10.5', '7.5 9.5']);
  const own = [0, 1, 2, 3].flatMap((side) => [51, 52, 53, 54, 55].map((at) => key(cellOf(side, at))));
  expect(new Set(own).size).toBe(20);
});

test('my corner is the near one on the left, and the others follow round the table', () => {
  expect([0, 1, 2, 3].map((color) => sideOf(color, 2))).toEqual([2, 3, 0, 1]);
  const where = [0, 1, 2, 3].map((side) => homeSpots(side, 4)[0]);
  expect(where.map((p) => [p.x < 7.5, p.y > 7.5])).toEqual([[true, true], [true, false], [false, false], [false, true]]);
  for (const n of [2, 4]) expect(new Set(homeSpots(0, n).map(key)).size).toBe(n);
});

test('pieces that share a square are all in sight, and inside it', () => {
  const seats = [seat(0, [0, 0, 13, -1]), seat(1, [0, 0, 5, LUDO_END]), seat(2, [26, 39, 39, 39])];
  const spots = ludoSpots(seats, 0);
  expect(spots).toHaveLength(12);
  const at = (color: number, piece: number) => spots.find((s) => s.color === color && s.piece === piece)!;
  // Alone it takes the square; my third piece is on the way out of the next colour, with two of theirs.
  expect(at(1, 2)).toMatchObject({ ...cellOf(1, 5), scale: 1 });
  const three = [at(0, 2), at(1, 0), at(1, 1)];
  expect(new Set(three.map(key)).size).toBe(3);
  const [cx, cy] = [cellOf(1, 0).x, cellOf(1, 0).y];
  for (const p of three) {
    expect(p.scale).toBeLessThan(1);
    expect(Math.max(Math.abs(p.x - cx), Math.abs(p.y - cy)) + p.scale / 2).toBeLessThanOrEqual(0.62);
  }
  // Whoever left has none on the board.
  expect(ludoSpots([{ ...seats[0], gone: true }, seats[1]], 0)).toHaveLength(4);
});

test('a piece walks square by square, comes out in one step, and ends in the middle', () => {
  expect(walkOf(0, 3, 6)).toEqual([4, 5, 6].map((at) => cellOf(0, at)));
  expect(walkOf(2, -1, 0)).toEqual([cellOf(2, 0)]);
  const last = walkOf(1, 54, LUDO_END).at(-1)!;
  expect(Math.max(Math.abs(last.x - 7.5), Math.abs(last.y - 7.5))).toBeLessThan(1.5);
});

test('a finger finds the piece it was after, and none when it was after none', () => {
  const spots = ludoSpots([seat(0, [4, 5, 30, -1])], 0);
  const at = (piece: number) => spots.find((s) => s.piece === piece)!;
  const cell = 24;
  const press = (x: number, y: number, movable: number[]) => nearestPiece(spots.filter((s) => movable.includes(s.piece)), { x, y }, cell)?.piece;
  expect(press(at(0).x * cell + 10, at(0).y * cell + 3, [0, 1, 2])).toBe(0);
  expect(press(at(1).x * cell + 22, at(1).y * cell, [0, 1, 2])).toBe(1);
  expect(press(at(0).x * cell, at(0).y * cell, [2])).toBeUndefined();
});

test('the board is as large as the room, with the die under it', () => {
  for (const [w, h] of [[360, 540], [375, 371], [390, 700], [940, 640]]) {
    const { size, status, foot } = ludoLayout(w, h);
    expect(size).toBeLessThanOrEqual(w);
    expect(size + status).toBeLessThanOrEqual(h);
    expect(status).toBeGreaterThanOrEqual(STATUS_LEAST);
    expect(foot).toBeGreaterThanOrEqual(status);
    expect(size === Math.floor(w - 16) || size === Math.floor(h - STATUS_LEAST)).toBe(true);
  }
});
