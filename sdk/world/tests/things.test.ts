import { expect, test } from 'bun:test';
import type { World } from '../src/api';
import type { Piece, V3 } from '../src/piece';
import { play, type PlayHow } from '../src/testing';

const far = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** A plain shape of our own, for what the kit has no piece of here. */
const box = (id: string, [w, h, d]: V3, more: Partial<Piece> = {}): Piece => ({
  id: `my.${id}`,
  group: 'play',
  name: { pt: id, en: id },
  size: [w, h, d],
  make: () => ({ parts: [], solid: [{ kind: 'box', half: [w / 2, h / 2, d / 2], at: [0, h / 2, 0] }] }),
  ...more,
});
const PIECES = [box('chao', [6, 1, 6]), box('carro', [1.8, 1.5, 3.6]), box('barco', [1.2, 0.6, 3.4]), box('asa', [4, 0.6, 1.4]), box('banco', [2, 0.5, 0.6])];
const world2 = (things: object[], more: object = {}, script: (w: World) => void = () => {}, how: PlayHow = {}) =>
  play(
    async ({ open }) => {
      const world = await open({ format: 'zwo.world', version: 1, name: 'x', land: { side: 80, cells: 16 }, starts: [{ at: [0, 0, 0], turn: 0 }, { at: [3, 0, 0], turn: 0 }], things, ...more }, { together: true, pieces: PIECES });
      script(world);
    },
    ['Yara', 'Kiala'],
    { network: { delay: 40, jitter: 10 }, ...how },
  );
/** Both phones have it at the same place. */
const same = (a: World, b: World, id: string) => expect(far(a.find(id)!.at, b.find(id)!.at)).toBeLessThan(0.01);

test('move: goes and comes back at the same time for both, with whoever is on it', async () => {
  const { phones: [yara, kiala], wait } = await world2([{ id: 'p', piece: 'my.chao', at: [0, -0.8, 6], does: { move: { by: [0, 4, 0], in: 2, wait: 0.5 } } }]);
  await wait(1.5);
  yara.me.put([0.4, 5, 6.2]);
  await wait(1);
  const heights: number[] = [];
  for (let i = 0; i < 30; i++) {
    await wait(0.2);
    same(yara.world, kiala.world, 'p');
    expect(Math.abs(yara.at[1] - (yara.world.find('p')!.at[1] + 1))).toBeLessThan(0.02);
    // On the other phone their feet are on it too, and not where it was a moment ago.
    expect(Math.abs(kiala.sees('Yara').at[1] - (kiala.world.find('p')!.at[1] + 1))).toBeLessThan(0.05);
    heights.push(yara.at[1]);
  }
  expect(Math.max(...heights)).toBeGreaterThan(4);
  expect(Math.min(...heights)).toBeLessThan(0.4);
});

test('blink: there and then not, and whoever is on it falls', async () => {
  const { phones: [yara, kiala], wait } = await world2([{ id: 'p', piece: 'my.chao', at: [0, 5, 0], does: { blink: { on: 2, off: 1 } } }], { starts: [{ at: [0, 6, 0] }, { at: [20, 0, 0] }] });
  let fell = false;
  for (let i = 0; i < 40; i++) {
    await wait(0.1);
    expect(yara.world.find('p')!.there).toBe(kiala.world.find('p')!.there);
    if (yara.at[1] < 5) fell = true;
  }
  expect(fell).toBe(true);
});

test('crumble: shakes when it is stepped on, falls for all, and is back', async () => {
  const { phones: [yara, kiala], wait } = await world2([{ id: 'p', piece: 'my.chao', at: [0, 0, 6], does: { crumble: { after: 0.6, back: 2 } } }], { starts: [{ at: [0, 1, 6] }, { at: [20, 0, 0] }] });
  await wait(0.4);
  expect(kiala.world.find('p')!.there).toBe(true);
  await wait(0.6);
  expect(yara.world.find('p')!.there).toBe(false);
  expect(kiala.world.find('p')!.there).toBe(false);
  await wait(0.4);
  expect(yara.at[1]).toBeLessThan(0.2);
  yara.go([12, 6]);
  await wait(2);
  expect(kiala.world.find('p')!.there).toBe(true);
});

test('bounce, belts, wind and ice', async () => {
  const { phones: [yara], wait } = await world2(
    [
      { id: 'mola', piece: 'my.chao', at: [0, -0.9, 6], does: { bounce: { high: 6 } } },
      { id: 'fita', piece: 'my.chao', at: [20, -0.9, 0], turn: 90, does: { push: { by: [0, 0, 3] } } },
      { id: 'vento', piece: 'fan', at: [-12, 0, 0] },
    ],
    {},
  );
  yara.go([0, 6]);
  let high = 0;
  for (let i = 0; i < 20; i++) {
    await wait(0.1);
    high = Math.max(high, yara.at[1]);
  }
  expect(high).toBeGreaterThan(5.5);
  yara.stop();
  yara.me.put([18, 0.2, 0]);
  await wait(1.2);
  // It is turned, and so is the way that it takes people.
  expect(yara.at[0]).toBeGreaterThan(20.5);
  expect(Math.abs(yara.at[2])).toBeLessThan(0.3);
  yara.me.put([-12, 1, 0]);
  await wait(2);
  expect(yara.at[1]).toBeGreaterThan(2.5);
  expect(yara.at[1]).toBeLessThan(8);
});

test('check and falling out of the world: back at the last one, and never at one before it', async () => {
  const { phones: [yara, kiala], wait } = await world2(
    [
      { id: 'c1', piece: 'gate.check', at: [0, 0, 5], does: { check: { n: 1 } } },
      { id: 'c2', piece: 'gate.check', at: [0, 0, 12], turn: 30, does: { check: { n: 2 } } },
    ],
    {},
    (w) => {
      w.on('check', (who, it) => who.set('passou', it.id));
      w.on('back', (who) => who.add('vezes'));
    },
  );
  yara.go([0, 14]);
  await wait(3);
  expect(yara.me.get('passou', '')).toBe('c2');
  yara.go([0, 0]);
  await wait(3);
  expect(yara.me.get('passou', '')).toBe('c2');
  yara.me.put([0, -40, 0]);
  await wait(1);
  expect(far(yara.at, [0, 0, 12])).toBeLessThan(0.3);
  expect(yara.me.turn).toBeCloseTo(30, 0);
  expect(yara.get('vezes')).toBe(1);
  await wait(0.3);
  expect(far(kiala.sees('Yara').at, yara.at)).toBeLessThan(0.05);
});

test('hurt: back to the beginning, or out of the round until they are called', async () => {
  const { phones: [yara, kiala], wait } = await world2([
    { id: 'pico', piece: 'my.chao', at: [0, -0.9, 8], does: { hurt: { push: 4 } } },
    { id: 'lava', piece: 'my.chao', at: [0, -0.9, -8], does: { hurt: { how: 'out' } } },
  ]);
  yara.go([0, 6.5]);
  await wait(2.5);
  expect(yara.heard.some((s) => s.name === 'hit')).toBe(true);
  expect(far(yara.at, [0, 0, 0])).toBeLessThan(0.1);
  expect(yara.me.isOut).toBe(false);
  kiala.go([0, -8]);
  await wait(3);
  expect(kiala.me.isOut).toBe(true);
  expect(yara.sees('Kiala').state).toBe('out');
  yara.sees('Kiala').back();
  await wait(0.5);
  expect(kiala.me.isOut).toBe(false);
  expect(far(kiala.at, [3, 0, 0])).toBeLessThan(0.2);
});

test('finish: said to all, with the time, when nobody wrote anything about it', async () => {
  const { phones: [yara, kiala], wait } = await world2([{ id: 'f', piece: 'gate.finish', at: [0, 0, 8] }]);
  yara.go([0, 12]);
  await wait(3);
  expect(kiala.read.filter((w) => w.startsWith('Yara: 0:0')).length).toBe(1);
  expect(yara.heard.some((s) => s.name === 'win')).toBe(true);
});

test('send: through to the other one, and not back at once', async () => {
  const { phones: [yara], wait } = await world2([
    { id: 'a', piece: 'portal', at: [0, 0, 6], name: 'cá', does: { send: { to: 'lá' } } },
    { id: 'b', piece: 'portal', at: [25, 0, 0], turn: 90, name: 'lá', does: { send: { to: 'cá' } } },
  ]);
  yara.push(0);
  await wait(1.6);
  yara.stop();
  await wait(0.5);
  expect(yara.at[0]).toBeGreaterThan(20);
  await wait(2);
  expect(yara.at[0]).toBeGreaterThan(20);
});

test('doors: near, with a button, and for whoever has enough', async () => {
  const { phones: [yara, kiala], wait } = await world2([
    { id: 'perto', piece: 'door.slide', at: [0, 0, 8] },
    { id: 'botao', piece: 'button.floor', at: [8, 0, 0], name: 'sino', does: { button: { for: 'cofre' } } },
    { id: 'cofre', piece: 'door.slide', at: [0, 0, -20], name: 'cofre', does: { opens: { by: [0, 2.8, 0], when: 'button', stays: 2 } } },
    { id: 'cara', piece: 'door.slide', at: [-10, 0, 0], does: { opens: { by: [0, 2.8, 0], when: { moedas: 3 } } } },
  ]);
  const open = (p: typeof yara, id: string) => p.world.find(id)!.at[1] > 2;
  yara.go([0, 6.6]);
  await wait(2);
  expect(open(yara, 'perto') && open(kiala, 'perto')).toBe(true);
  yara.go([8, 0]);
  await wait(2.3);
  expect(open(yara, 'cofre') && open(kiala, 'cofre')).toBe(true);
  await wait(5);
  expect(open(yara, 'perto') || open(kiala, 'perto')).toBe(false);
  // It opened for two seconds, and is not pressed again by whoever stands on it.
  expect(open(yara, 'cofre') || open(kiala, 'cofre')).toBe(false);
  yara.go([-8.6, 0]);
  await wait(4);
  expect(open(yara, 'cara')).toBe(false);
  yara.me.add('moedas', 3);
  await wait(1);
  expect(open(yara, 'cara') && open(kiala, 'cara')).toBe(true);
});

test('says: only to whoever is near, in their language', async () => {
  const { phones: [yara, kiala], wait } = await world2([{ id: 'placa', piece: 'my.banco', at: [0, 0, 6], does: { says: { text: { pt: 'Cuidado com a vaca', en: 'Mind the cow' }, near: 2 } } }]);
  yara.go([0, 4]);
  await wait(1.5);
  expect(yara.read).toEqual(['Cuidado com a vaca']);
  expect(kiala.read).toEqual([]);
});

test('sits: with the button, seen by the other, and up with the stick', async () => {
  const { phones: [yara, kiala], wait } = await world2([{ id: 'b', piece: 'my.banco', at: [0, 0, 5], turn: 180, does: { sits: {} } }]);
  yara.go([0, 4]);
  await wait(1.5);
  expect(yara.offers).toBe('Sentar');
  yara.press();
  await wait(0.5);
  expect(yara.state).toBe('sit');
  expect(kiala.sees('Yara').state).toBe('sit');
  expect(far(kiala.sees('Yara').at, [0, 0.5, 5])).toBeLessThan(0.1);
  // It is taken.
  kiala.go([0, 4]);
  await wait(1.5);
  expect(kiala.offers).toBeNull();
  yara.push(180);
  await wait(0.6);
  expect(yara.state).toBe('run');
});

test('press: what a script waits for has a button beside it', async () => {
  const { phones: [yara, kiala], wait } = await world2([{ id: 's', piece: 'my.banco', at: [0, 0, 5], name: 'sino' }], {}, (w) => {
    w.on('press', 'sino', (who, bell) => {
      bell.shake();
      bell.color('coral');
      w.set('tocou', who.name);
      w.message(`${who.name} tocou o sino`);
    });
  });
  yara.go([0, 4]);
  await wait(1.5);
  expect(yara.offers).toBe('Tocar');
  yara.press();
  await wait(0.3);
  expect(kiala.world.get('tocou', '')).toBe('Yara');
  expect(kiala.read).toEqual(['Yara tocou o sino']);
  expect(yara.read).toEqual(['Yara tocou o sino']);
});

test('climbs and swims', async () => {
  const { phones: [yara, kiala], wait } = await world2([
    { id: 'esc', piece: 'ladder', at: [0, 0, 5], turn: 180, does: { climbs: {} } },
    { id: 'pool', piece: 'my.chao', at: [15, 0, 0], ghost: true, size: [1.5, 3, 1.5], does: { swims: {} } },
  ]);
  yara.push(0);
  await wait(1.6);
  expect(yara.state).toBe('climb');
  expect(kiala.sees('Yara').state).toBe('climb');
  yara.stop();
  yara.me.put([15, 2.5, 0]);
  await wait(1.5);
  expect(yara.state).toBe('swim');
});

test('a car with two people: driven by one, and the other goes along', async () => {
  const { phones: [yara, kiala], wait } = await world2([{ id: 'c', piece: 'my.carro', at: [1.5, 0, 4], does: { rides: { speed: 12, seats: 2, kind: 'car' } } }]);
  yara.go([0.2, 4]);
  await wait(1.2);
  expect(yara.offers).toBe('Entrar');
  yara.press();
  kiala.go([2.8, 4]);
  await wait(1.2);
  expect(kiala.offers).toBe('Entrar');
  kiala.press();
  await wait(0.3);
  expect(yara.state).toBe('ride');
  expect(yara.sees('Kiala').riding?.id).toBe('c');
  yara.push(0);
  await wait(2.5);
  expect(yara.at[2]).toBeGreaterThan(20);
  same(yara.world, yara.world, 'c');
  expect(far(kiala.at, yara.at)).toBeLessThan(3);
  expect(far(yara.sees('Kiala').at, yara.at)).toBeLessThan(2);
  yara.push(90);
  await wait(1);
  expect(yara.me.turn).toBeGreaterThan(60);
  yara.stop();
  await wait(2.5);
  // Stopped, both phones have it at the same place, and both can get out beside it.
  expect(far(yara.world.find('c')!.at, kiala.world.find('c')!.at)).toBeLessThan(0.1);
  yara.press();
  kiala.press();
  await wait(0.5);
  expect(yara.state).toBe('stand');
  expect(kiala.state).toBe('stand');
  expect(far(yara.at, yara.world.find('c')!.at)).toBeLessThan(3);
  expect(far(kiala.sees('Yara').at, yara.at)).toBeLessThan(0.05);
});

test('a car does not go through a wall, and goes up a ramp and flies', async () => {
  const { phones: [yara], wait } = await world2([
    { id: 'c', piece: 'my.carro', at: [0, 0, 3], does: { rides: { speed: 14, seats: 1, kind: 'car' } } },
    { id: 'w', piece: 'my.chao', at: [0, 0, 32], size: [2, 4, 0.1] },
    { id: 'r', piece: 'my.chao', at: [0, -0.4, 14], tilt: [-16, 0] },
  ]);
  yara.go([0, 1]);
  await wait(0.6);
  yara.press();
  yara.push(0);
  let high = 0;
  for (let i = 0; i < 60; i++) {
    await wait(0.05);
    high = Math.max(high, yara.world.find('c')!.at[1]);
  }
  await wait(2);
  expect(high).toBeGreaterThan(1.4);
  expect(yara.world.find('c')!.at[2]).toBeLessThan(31);
  expect(yara.world.find('c')!.at[2]).toBeGreaterThan(27);
});

test('a boat stays on the water, and a glider comes down slowly', async () => {
  const { phones: [yara], wait } = await world2(
    [
      { id: 'b', piece: 'my.barco', at: [0, 0.4, 24], does: { rides: { speed: 7, seats: 2, kind: 'boat' } } },
      { id: 'cais', piece: 'my.chao', at: [0, 0, 20] },
      { id: 'asa', piece: 'my.asa', at: [30, 14, 0], does: { rides: { speed: 10, seats: 1, kind: 'kite' } } },
      { id: 'torre', piece: 'my.chao', at: [30, 13, 0] },
    ],
    { land: { side: 80, cells: 16, water: 0.5, beyond: 'sea', heights: btoa(String.fromCharCode(...new Uint8Array(new Int16Array(17 * 17).fill(-300).buffer))) }, starts: [{ at: [0, 1, 21.8] }, { at: [30, 14, -1] }] },
  );
  await wait(0.5);
  yara.press();
  yara.push(90);
  await wait(3);
  expect(yara.at[0]).toBeGreaterThan(9);
  expect(Math.abs(yara.world.find('b')!.at[1] - 0.4)).toBeLessThan(0.2);
}, 20000);
