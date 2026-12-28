import { expect, test } from 'bun:test';

import { beatOnce, whatIsOver } from '@/data/live-over';

const says = (status: number, code: string) => Object.assign(new Error(code), { status, code });
const no = (err: unknown) => async () => Promise.reject(err);
const yes = async () => {};

test('a live is over when the server says so, and not when nobody answers', () => {
  expect(whatIsOver(says(404, 'no_live'))).toBe('ended');
  expect(whatIsOver(says(403, 'banned'))).toBe('banned');
  for (const err of [says(500, 'internal'), says(429, 'rate_limited'), new TypeError('Network request failed'), null]) expect(whatIsOver(err)).toBeNull();
});

test('back from another app after a minute, whoever lost their place comes in again (#814)', async () => {
  let joined = 0;
  const join = async () => void (joined += 1);
  expect(await beatOnce({ beat: yes, join }, () => true)).toBeNull();
  expect(joined).toBe(0);
  expect(await beatOnce({ beat: no(says(404, 'no_live')), join }, () => true)).toBeNull();
  expect(joined).toBe(1);
  expect(await beatOnce({ beat: no(says(404, 'no_live')), join: no(says(404, 'no_live')) }, () => true)).toBe('ended');
  expect(await beatOnce({ beat: no(says(404, 'no_live')), join: no(new TypeError('Network request failed')) }, () => true)).toBeNull();
  expect(await beatOnce({ beat: no(says(403, 'banned')), join }, () => true)).toBe('banned');
  // Who left meanwhile is not put back in.
  await beatOnce({ beat: no(says(404, 'no_live')), join }, () => false);
  expect(joined).toBe(1);
});
