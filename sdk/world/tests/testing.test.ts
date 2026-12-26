import { expect, test } from 'bun:test';
import { play } from '../src/testing';

test('many who wait at the same time wait in the same time', async () => {
  const { phones: [a, b], wait } = await play({ format: 'zwo.world', version: 1, name: 'x', starts: [{ at: [0, 0, 0], turn: 0 }, { at: [2, 0, 0], turn: 0 }] }, ['Yara', 'Kiala']);
  const from = a.world.time;
  const some = async (many: number, much: number) => {
    for (let k = 0; k < many; k++) await wait(much);
  };
  await Promise.all([some(20, 0.1), some(10, 0.2), wait(2)]);
  expect(a.world.time - from).toBeGreaterThan(1.9);
  expect(a.world.time - from).toBeLessThan(2.6);
  expect(Math.abs(a.world.time - b.world.time)).toBeLessThan(0.05);
});
