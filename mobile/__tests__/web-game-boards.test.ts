import { expect, test } from 'bun:test';

import { readKept, readStanding, scoreWords } from '../data/web-games/board-model';

const ROW = { rank: 1, user_id: 'u1', name: 'Nzinga Costa', username: 'nzinga', avatar: '/a.jpg', score: 12, me: false, at: '2026-12-25T10:00:00Z' };
const TABLE = { board: { id: 'duels', name: { pt: 'Duelos ganhos', en: 'Duels won' }, order: 'desc', unit: '', min: 0, max: 100 }, scope: 'chat', rows: [ROW], me: null, shown: 'friends' };

test('a board is read as it comes, and what is wrong in it is left out', () => {
  const it = readStanding({ ...TABLE, rows: [ROW, null, { ...ROW, score: 'x' }, { ...ROW, rank: 2, name: '', me: true }], me: { ...ROW, rank: 2, me: true } })!;
  expect(it.rows.map((r) => [r.rank, r.name, r.me])).toEqual([[1, 'Nzinga Costa', false], [2, 'nzinga', true]]);
  expect(it.me?.rank).toBe(2);
  expect(it).toMatchObject({ name: { pt: 'Duelos ganhos', en: 'Duels won' }, ascending: false, unit: '' });
  for (const bad of [null, {}, { board: {} }, 'x', []]) expect(readStanding(bad)).toBeNull();
  expect(readStanding({ ...TABLE, rows: 'x' })!.rows).toEqual([]);
});

test('a result is told back as the best one, with its place only when there is one', () => {
  expect(readKept({ best: 9, rank: 2, new: true })).toEqual({ best: 9, rank: 2, new: true });
  expect(readKept({ best: 9, rank: null })).toEqual({ best: 9, new: false });
  expect(readKept({ best: 'x' })).toBeNull();
});

test('a time is read as a time, and a number with what it counts', () => {
  expect(scoreWords(1234, '', 'en')).toBe('1,234');
  expect(scoreWords(12, 'm', 'pt')).toBe('12 m');
  expect(scoreWords(9870, 'ms', 'pt')).toBe('9,87 s');
  expect(scoreWords(83_400, 'ms', 'en')).toBe('1:23');
});
