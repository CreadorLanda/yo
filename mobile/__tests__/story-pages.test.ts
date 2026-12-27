import { expect, test } from 'bun:test';

import { byAuthor, inRows, landing, placesFor, runsOf, together } from '../data/story-pages';

const s = (id: string, authorId: string, isViewed = false) => ({ id, authorId, user: authorId, isViewed });
const feed = [s('a1', 'ana', true), s('a2', 'ana'), s('a3', 'ana'), s('b1', 'bia', true), s('b2', 'bia', true), s('c1', 'caio')];

test('a sideways swipe goes by person, not by story', () => {
  expect(runsOf(feed).map((r) => [r.first, r.last])).toEqual([[0, 2], [3, 4], [5, 5]]);
});

test('somebody who comes up twice in the list is two pages, in the order of the list', () => {
  const twice = [s('a1', 'ana'), s('b1', 'bia'), s('a2', 'ana')];
  const runs = runsOf(twice);
  expect(runs).toHaveLength(3);
  expect(new Set(runs.map((r) => r.key)).size).toBe(3);
});

test('playing the moments of one person, each one is a page', () => {
  expect(runsOf(feed.slice(0, 3), true)).toHaveLength(3);
});

test('a page keeps its name when stories come in before it', () => {
  const before = runsOf(feed)[1].key;
  expect(runsOf([s('z1', 'zito'), ...feed])[2].key).toBe(before);
});

test('it opens at the first one not seen, or at the start when all are', () => {
  const [ana, bia] = runsOf(feed);
  expect(landing(feed, ana, {})).toBe('a2');
  expect(landing(feed, bia, {})).toBe('b1');
});

test('coming back to somebody, it is where it was left', () => {
  const [ana] = runsOf(feed);
  expect(landing(feed, ana, { [ana.key]: 'a3' })).toBe('a3');
  expect(landing(feed, ana, { [ana.key]: 'gone' })).toBe('a2'); // that one has expired
});

test('the pages stay where they are on the cube when the list moves under them', () => {
  const runs = runsOf(feed);
  const at = { key: runs[1].key, place: 7 };
  expect(placesFor(runs, at)).toEqual([6, 7, 8]);
  const more = runsOf([s('z1', 'zito'), ...feed]);
  expect(placesFor(more, at)[2]).toBe(7);
  expect(placesFor(more, { key: 'gone', place: 7 })).toBeNull();
});

test('each person has one face, those with something new first, and it opens on the first not seen', () => {
  const faces = byAuthor([s('1', 'ana', true), s('2', 'rui', true), s('3', 'ana', false), s('4', 'ana', false), s('5', 'eva', false)]);
  expect(faces.map((f) => [f.key, f.next.id, f.seen])).toEqual([['ana', '3', false], ['eva', '5', false], ['rui', '2', true]]);
  expect(faces[0].stories.map((x) => x.id)).toEqual(['1', '3', '4']);
});

test('all the stories of one person come before those of the next, however the server mixes them', () => {
  const mixed = [s('1', 'ana'), s('2', 'rui'), s('3', 'ana', true), s('4', 'eva'), s('5', 'rui')];
  expect(together(mixed).map((x) => x.id)).toEqual(['1', '3', '2', '5', '4']);
  expect(runsOf(together(mixed)).map((r) => r.key)).toEqual(['ana', 'rui', 'eva']);
  // The one that opens is inside the person's own run, so the rest of theirs follow.
  expect(together(together(mixed))).toEqual(together(mixed));
});

test('no row of stories ends in a hole', () => {
  expect(inRows([])).toEqual([]);
  expect(inRows([1])).toEqual([[1]]);
  expect(inRows([1, 2])).toEqual([[1, 2]]);
  expect(inRows([1, 2, 3, 4, 5])).toEqual([[1], [2, 3], [4, 5]]);
});

test('a list that grows at its end keeps its rows where they are', () => {
  expect(inRows([1, 2, 3], 'last')).toEqual([[1, 2], [3]]);
  expect(inRows([1, 2, 3, 4, 5], 'last').slice(0, 1)).toEqual(inRows([1, 2, 3], 'last').slice(0, 1));
});
