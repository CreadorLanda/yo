import { beforeEach, expect, mock, test } from 'bun:test';

import { MAKA } from '../data/play-model';

/** The app draws a game as soon as it knows it, and offers it only once the server does. */
let answer: () => Promise<{ games: string[] }> = async () => ({ games: [] });
let calls = 0;
mock.module('../data/api/play', () => ({
  offeredGames: () => {
    calls += 1;
    return answer();
  },
}));
const { askOffered, getOffered, resetOffered } = await import('../data/play-offered');
const FIRST = [MAKA, 'chess', 'checkers', 'connect4'];

beforeEach(() => {
  resetOffered();
  calls = 0;
});

test('until the server says, only what every server has', () => {
  expect([...getOffered()]).toEqual(FIRST);
});

test('then what both know, in the order of the app', async () => {
  answer = async () => ({ games: ['connect4', 'burro', 'a-game-to-come', MAKA, 'chess'] });
  await askOffered();
  expect([...getOffered()]).toEqual([MAKA, 'burro', 'chess', 'connect4']);
});

test('a server from before this list has the first four', async () => {
  answer = async () => {
    throw new Error('404');
  };
  await askOffered();
  expect([...getOffered()]).toEqual(FIRST);
  // And it is asked again: it may only have been the network.
  answer = async () => ({ games: [...FIRST, 'burro'] });
  await askOffered();
  expect(getOffered()).toContain('burro');
});

test('an answer is kept, and many lists on screen ask once', async () => {
  answer = async () => ({ games: [...FIRST, 'burro'] });
  await Promise.all([askOffered(), askOffered(), askOffered()]);
  await askOffered();
  expect(calls).toBe(1);
  const first = getOffered();
  expect(getOffered()).toBe(first);
});
