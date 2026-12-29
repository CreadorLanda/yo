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
    // Four rounds, from eight to one, and none of them lasts until the time is up.
    expect(it.rounds.map((r) => r.leg)).toEqual([0, 1, 2, 3]);
    expect(it.rounds[0].in).toBe(8);
    for (const [i, r] of it.rounds.entries()) {
      if (i) expect(r.in).toBeLessThan(it.rounds[i - 1].in);
      expect(r.long).toBeGreaterThan(5);
      expect(r.long).toBeLessThan(100);
    }
    expect(it.long).toBeLessThan(330);
    expect(it.won).not.toBe('');
  }
  expect(all).toBeGreaterThan(8);
}, 90_000);
