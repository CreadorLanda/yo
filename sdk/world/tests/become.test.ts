import { expect, test } from 'bun:test';
import { readWorld, writeWorld, type Thing, type WorldFile } from '../src/format.ts';
import { heightOf } from '../src/land.ts';
import { play } from '../src/testing/index.ts';

const world = (things: Thing[], high = 1, more: object = {}): WorldFile => {
  const { world } = readWorld({ format: 'zwo.world', version: 1, land: { side: 40, cells: 32, water: null, beyond: 'nothing' }, starts: [{ at: [0, high, 0] }], ...more });
  world.land!.heights.fill(high);
  return { ...world, things };
};
const pad = (id: string, at: [number, number, number], more: Partial<Thing> = {}): Thing => ({ id, piece: 'pad.round', at, ...more });

test('a world that is being made changes under whoever plays in it, and they stay where they are', async () => {
  const { phones: [yara, kiala], wait } = await play(async ({ open }) => {
    await open(JSON.parse(writeWorld(world([pad('a', [5, 1, 0]), { id: 'm', piece: 'coin', at: [2, 1, 0] }]))), { together: true });
  }, ['Yara', 'Kiala']);
  await wait(1);
  yara.go([2, 0]);
  await wait(2);
  expect(yara.get('moedas')).toBe(1);
  const at = yara.at;
  // One is moved, one is new, and the coin that was taken is still the same one.
  for (const p of [yara, kiala]) await p.game.become(world([pad('a', [6, 1, 0], { color: 'coral' }), { id: 'm', piece: 'coin', at: [2, 1, 0] }, { id: 'c', piece: 'crate', at: [-5, 1, 0] }]));
  await wait(0.5);
  expect(yara.at[0]).toBeCloseTo(at[0], 1);
  expect(yara.get('moedas')).toBe(1);
  expect(yara.game.find('a')!.at[0]).toBe(6);
  expect(yara.game.things.map((t) => t.id).sort()).toEqual(['a', 'c', 'm']);
  expect(yara.game.find('m')!.there).toBe(false);
  // The ground goes up with them on it.
  for (const p of [yara, kiala]) await p.game.become(world([pad('a', [6, 4, 0])], 4));
  await wait(0.5);
  expect(yara.at[1]).toBeCloseTo(4, 1);
  expect(heightOf(yara.game.land!, 0, 0)).toBeCloseTo(4, 3);
  expect(kiala.sees('Yara')!.at[1]).toBeCloseTo(4, 0);
});

test('what is only for the editor is not there in the game, nor when it becomes so', async () => {
  const { phones: [yara], wait } = await play(async ({ open }) => {
    await open(JSON.parse(writeWorld(world([pad('a', [5, 1, 0], { guide: true }), pad('b', [-5, 1, 0]), { id: 'c', piece: 'coin', at: [0, 5, 0] }]))));
  }, ['Yara']);
  await wait(0.2);
  expect(yara.game.things.map((t) => t.id)).toEqual(['b', 'c']);
  expect(yara.game.find('a')).toBeUndefined();
  await yara.game.become(world([pad('a', [5, 1, 0]), pad('b', [-5, 1, 0], { guide: true }), { id: 'c', piece: 'coin', at: [0, 5, 0] }]));
  await wait(0.2);
  expect(yara.game.things.map((t) => t.id).sort()).toEqual(['a', 'c']);
});
