import { expect, test } from 'bun:test';

import { whoDraws, type Asked, type Eyes } from '../data/lens/who-draws';

const phone: Asked = { engine: 'able', weak: false, wanted: false, busy: false, waited: false };
const after = (now: Eyes, how: Partial<Asked>) => whoDraws(now, { ...phone, ...how });

test('a phone that draws filters has ours from the start, and a weak one only when a filter is wanted', () => {
  expect(after('nobody', {})).toBe('ours');
  expect(after('nobody', { weak: true })).toBe('plain');
  expect(after('plain', { weak: true, wanted: true })).toBe('ours');
  expect(after('ours', { weak: true })).toBe('plain');
});

test('nobody waits long for the answer, and the camera that came meanwhile stays until a filter is wanted', () => {
  expect(after('nobody', { engine: 'asking' })).toBe('nobody');
  expect(after('nobody', { engine: 'asking', waited: true })).toBe('plain');
  expect(after('plain', { engine: 'asking', waited: true, wanted: true })).toBe('plain');
  expect(after('plain', {})).toBe('plain');
  expect(after('plain', { wanted: true })).toBe('ours');
});

test('nothing changes the camera while it films, but its end', () => {
  expect(after('plain', { wanted: true, busy: true })).toBe('plain');
  expect(after('ours', { weak: true, busy: true })).toBe('ours');
  expect(after('ours', { engine: 'none', busy: true })).toBe('plain');
});

test('without an engine it is the plain one', () => {
  for (const now of ['nobody', 'plain', 'ours'] as const) expect(after(now, { engine: 'none', wanted: true })).toBe('plain');
});
