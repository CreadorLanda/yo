import { expect, test } from 'bun:test';
import { race } from './race';

test('those who run it by themselves get to the end, not all at once, and not without falling', async () => {
  let falls = 0;
  for (const seed of [1, 2, 3]) {
    const it = await race(seed);
    expect(it.left).toEqual([]);
    expect(it.done.length).toBe(7);
    // A race is short, and the first is not alone at the end for long.
    expect(it.done[0].at).toBeGreaterThan(22);
    expect(it.done[0].at).toBeLessThan(45);
    expect(it.done[6].at - it.done[0].at).toBeGreaterThan(4);
    falls += Object.values(it.falls).reduce((a, b) => a + b, 0);
  }
  expect(falls).toBeGreaterThan(5);
}, 60_000);
