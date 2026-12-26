import { expect, test } from 'bun:test';
import type { Laid, World } from '../src/index';
import { readRun } from '../src/ghost';
import { play } from '../src/testing/index';

const world = (things: object[] = [], more: object = {}) => ({ format: 'zwo.world', version: 1, name: 'Aqui', starts: [{ at: [0, 0, 0], turn: 0 }], things: [{ id: 'floor', piece: 'pad.square', at: [0, -0.42, 0], size: [12, 1, 12] }, ...things], ...more });
const bit = {
  format: 'zwo.world',
  version: 1,
  name: 'Troço',
  things: [
    { id: 'a', piece: 'pad.round', at: [2, 0, 4], turn: 10, name: 'fim', does: { move: { by: [1, 0, 0], in: 2 } } },
    { id: 'b', piece: 'coin', at: [0, 0.2, 3] },
    { id: 'c', piece: 'pad.leaf', at: [0, 0, 8], does: { crumble: { after: 0.3, back: 3 } } },
  ],
};
/** Every phone lays the same bit whenever `way` changes, as a game does for each round. */
async function two(names = ['Yara', 'Kiala']) {
  const worlds: World[] = [];
  const parts: Laid[] = [];
  const it = await play(async ({ open }) => {
    const w = await open(world(), { together: true, hands: true });
    const n = worlds.push(w) - 1;
    w.on('value', 'way', (way) => {
      if (way === 0) parts[n]?.drop();
      else if (typeof way === 'number') parts[n] = w.lay(bit, { slot: 3, at: [0, way, 0], turn: 90, flip: way > 1 });
    });
  }, names);
  await it.wait(0.5);
  return { ...it, worlds, parts };
}

test('a world is laid in another one, turned and in a mirror, the same on every phone', async () => {
  const { worlds, parts, wait } = await two();
  worlds[0].set('way', 1);
  await wait(0.5);
  for (const p of parts) expect(p.things.length).toBe(3);
  // Turned by 90 degrees, what was ahead is to the side.
  expect(parts[0].find('coin')!.at).toEqual([3, 1.2, 0]);
  expect(parts[0].things.map((t) => t.id)).toEqual(parts[1].things.map((t) => t.id));
  worlds[1].set('way', 2);
  await wait(0.5);
  const [a, b] = parts.map((p) => p.find('fim')!.at);
  expect(Math.hypot(a[0] - b[0], a[2] - b[2])).toBeLessThan(0.02);
  // In the mirror it is on the other side: z was -2, and what moved it that way moves it back.
  expect(a[2]).toBeGreaterThan(1.9);
  expect(worlds[0].all('pad.round').length).toBe(1);
});

test('nothing of what was laid is left in the state of the room', async () => {
  const { phones: [yara], worlds, parts, wait } = await two();
  worlds[0].set('way', 1);
  await wait(0.4);
  yara.go('coin');
  await wait(1.6);
  expect(yara.points).toEqual({ moedas: 1 });
  parts[0].find('fim')!.color('coral');
  await wait(4);
  expect(Object.keys(worlds[1].room!.all()).some((k) => k.includes('~'))).toBe(true);
  worlds[0].set('way', 0);
  await wait(2.5);
  expect(worlds[1].all('coin')).toEqual([]);
  expect(Object.keys(worlds[1].room!.all()).filter((k) => k.includes('~'))).toEqual([]);
});

test('the water goes up by the clock, for whoever comes later too, and people swim in it', async () => {
  const worlds: World[] = [];
  const land = { side: 32, cells: 16, water: -4, beyond: 'nothing' };
  const { phones: [yara], wait, joins } = await play(async ({ open }) => {
    worlds.push(await open({ format: 'zwo.world', version: 1, name: 'Rio', land, starts: [{ at: [0, 0, 0] }], things: [] }, { together: true }));
  }, ['Yara']);
  await wait(0.5);
  expect(worlds[0].water()).toBe(-4);
  worlds[0].water(6, 10);
  await wait(5);
  expect(worlds[0].water()).toBeCloseTo(1, 1);
  await joins('Kiala');
  await wait(1);
  expect(Math.abs(worlds[1].water()! - worlds[0].water()!)).toBeLessThan(0.1);
  expect(yara.me.state).toBe('swim');
  await wait(5);
  expect(worlds[1].water()).toBe(6);
});

test('a run is a small text, and a ghost goes where they went', async () => {
  const { phones: [yara], worlds, wait } = await two(['Yara']);
  const [w] = worlds;
  const run = w.record();
  yara.go([4, 4]);
  await wait(0.6);
  yara.jump();
  await wait(1.4);
  yara.go([-4, 2]);
  await wait(2.5);
  const text = run.stop();
  expect(text.length).toBeLessThan(700);
  expect(readRun(text).length).toBeGreaterThan(20);
  const last = readRun(text).at(-1)!;
  expect(Math.hypot(last.x - yara.at[0], last.z - yara.at[2])).toBeLessThan(1.3);
  // Whatever somebody else wrote there is nothing, and breaks nothing.
  for (const odd of [null, '', '%%%', 'AAAA', btoa('x'.repeat(5000)), 7, {}]) w.ghost(odd as string)();
  const stop = w.ghost(text);
  await wait(1);
  expect(w.people.length).toBe(1);
  stop();
});

test('a friend who is up there gives a hand to whoever hangs from the edge', async () => {
  const worlds: World[] = [];
  const helped: string[] = [];
  const { phones: [yara, kiala], wait, until } = await play(async ({ open }) => {
    const w = await open(world([{ id: 'wall', piece: 'pad.square', at: [0, 0, 8], size: [2, 6.2, 2] }]), { together: true, hands: true });
    worlds.push(w);
    w.on('help', (who, friend) => void helped.push(`${who.name} ${friend.name}`));
  }, ['Yara', 'Kiala'], { network: { delay: 60 } });
  await wait(0.5);
  worlds[1].me.put([0.6, 2.7, 6.2]);
  worlds[0].me.put([0, 0, 2]);
  await wait(0.5);
  yara.go([0, 8]);
  await wait(0.25);
  yara.jump();
  await until(() => kiala.offers === 'Dar a mão', 3, 'An offer to help');
  kiala.press();
  await wait(0.6);
  expect(helped).toEqual(['Kiala Yara']);
  expect(yara.at[1]).toBeGreaterThan(2.4);
});
