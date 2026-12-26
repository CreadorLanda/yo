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

test('what waits for a model appears when it comes, once for everybody, and things keep the same number on every phone', async () => {
  const { phones: [yara, kiala], wait, joins } = await play(
    async ({ open }) => {
      const world = await open(
        { ...file, things: [{ id: 't1', piece: 'my.bloco', at: [0, 0, 8] }, { id: 'jangada', piece: 'pad.round', at: [6, 0, 0], does: { move: { by: [0, 0, 6], in: 3 } } }] },
        { together: true },
      );
      // One of them is slower.
      if (world.me.name === 'Kiala') await world.wait(0.7);
      await world.model('bloco.glb', { high: 2 });
      world.add({ piece: 'my.bloco', at: [4, 0, 8] });
      world.add({ piece: 'my.bloco', at: [8, 0, 8], tags: ['ultimo'], does: { move: { by: [0, 0, 5], in: 2 } } });
    },
    ['Yara', 'Kiala'],
    { folder, network: { delay: 60 } },
  );
  await wait(1.5);
  const ids = (p: typeof yara) => p.world.things.map((t) => `${t.id} ${t.piece}`).sort();
  expect(ids(yara).length).toBe(4);
  expect(ids(kiala)).toEqual(ids(yara));
  // On what moves they are told by the number of the thing that they stand on.
  yara.me.put(yara.world.all('ultimo')[0].at.map((n, i) => (i === 1 ? 2.1 : n)) as [number, number, number]);
  await wait(2.1);
  const beside = (p: typeof yara) => [0, 1, 2].map((i) => p.sees('Yara').at[i] - p.world.all('ultimo')[0].at[i]);
  expect(Math.hypot(...beside(yara).map((v, i) => v - beside(kiala)[i]))).toBeLessThan(0.03);
  expect(yara.at[1]).toBeCloseTo(2, 1);
  yara.world.all('ultimo')[0].drop();
  await wait(0.3);
  const zuri = await joins('Zuri');
  await wait(0.5);
  expect(ids(zuri)).toEqual(ids(yara));
  expect(ids(zuri).length).toBe(3);
});

test('code that is too early for a model says what to write', async () => {
  await expect(play(async ({ open }) => void (await open(file)).add({ piece: 'my.casa', at: [0, 0, 0] }), ['Yara'], { folder })).rejects.toThrow("await world.model('casa.glb')");
});
