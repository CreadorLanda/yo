import { expect, test } from 'bun:test';
import { match } from './race';

test('a match by those who play by themselves: hard, and won by one of them', async () => {
  let all = 0;
  for (const seed of [1, 2, 3, 4]) {
    const it = await match(seed);
    const falls = Object.values(it.falls).reduce((a, b) => a + b, 0);
    expect(it.done.length).toBeGreaterThanOrEqual(2);
    expect(it.done[0].at).toBeGreaterThan(33);
    all += falls;
    // Before the time is up: the fastest got there, and that was the end of it.
    expect(it.race).toBeLessThan(100);
    expect(it.final).toBeGreaterThan(9);
    expect(it.final).toBeLessThan(50);
    expect(it.won).not.toBe('');
  }
  expect(all).toBeGreaterThan(8);
}, 90_000);
