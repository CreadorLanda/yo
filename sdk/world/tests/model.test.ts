import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { play } from '../src/testing';
import { glb } from './glb.mjs';

const folder = mkdtempSync(path.join(tmpdir(), 'zwo-models-'));
beforeAll(async () => {
  mkdirSync(path.join(folder, 'public/casa'), { recursive: true });
  writeFileSync(path.join(folder, 'public/casa/Torre Alta.glb'), await glb({ plays: 'gira' }));
  writeFileSync(path.join(folder, 'public/bloco.glb'), await glb({ small: true }));
});
afterAll(() => rmSync(folder, { recursive: true }));
const file = { format: 'zwo.world', version: 1, name: 'x', land: { side: 60, cells: 16 }, starts: [{ at: [0, 0, 0], turn: 0 }], things: [] };

test('a model stands on its feet, as high as it is asked to be, and one stands on it', async () => {
  const { phones: [yara], wait } = await play(
    async ({ open }) => {
      const world = await open(file);
      const piece = await world.model('casa/Torre Alta.glb', { high: 4 });
      expect(piece.id).toBe('my.torre-alta');
      world.add({ id: 'torre', piece: piece.id, at: [0, 0, 6] });
    },
    ['Yara'],
    { folder },
  );
  // It is 1 × 2 × 1 and its file has it far from the middle: here it is twice as big, and where it was put.
  yara.me.put([0, 7, 6]);
  await wait(1.5);
  expect(yara.at[1]).toBeCloseTo(4, 1);
  yara.me.put([0, 0, 0]);
  yara.go([0, 12]);
  await wait(2);
  expect(yara.at[2]).toBeLessThan(4.8);
});

test('one that meshopt made small is a crate that is pushed', async () => {
  const { phones: [yara], wait } = await play(
    async ({ open }) => {
      const world = await open(file);
      await world.model('bloco.glb', { high: 1, kilos: 10, touch: 'box' });
      world.add({ id: 'bloco', piece: 'my.bloco', at: [0, 0, 3] });
    },
    ['Yara'],
    { folder },
  );
  yara.go([0, 9]);
  await wait(2.5);
  expect(yara.world.find('bloco')!.at[2]).toBeGreaterThan(3.8);
});

test('a file that is not there is said by its name', async () => {
  await expect(play(async ({ open }) => void (await (await open(file)).model('nada.glb')), ['Yara'], { folder })).rejects.toThrow('nada.glb');
});
