import { expect, test } from 'bun:test';
import type { World } from '../src/api';
import { play, type Phone, type PlayHow } from '../src/testing';

/** A square of ground with these things on it. */
const land = { side: 60, cells: 16 };
const worldOf = (things: object[], more: object = {}) => ({ format: 'zwo.world', version: 1, name: 'Teste', land, starts: [{ at: [0, 0, 0], turn: 0 }, { at: [3, 0, 0], turn: 0 }], things, ...more });
const two = (things: object[], script: (world: World) => void = () => {}, how: PlayHow = {}, more: object = {}) =>
  play(async ({ open }) => script(await open(worldOf(things, more), { together: true })), ['Yara', 'Kiala'], { network: { delay: 40 }, ...how });
const far = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test('somebody who runs is seen running by the other one', async () => {
  const { phones: [yara, kiala], wait } = await two([]);
  await wait(0.5);
  expect(yara.world.people.map((p) => p.name).sort()).toEqual(['Kiala', 'Yara']);
  expect(kiala.sees('Yara').look).toEqual(yara.me.look);
  expect(yara.sees('Kiala').look).toEqual(kiala.me.look);
  expect(yara.me.look).not.toEqual(kiala.me.look);
  yara.go([0, 12]);
  await wait(1);
  const seen = kiala.sees('Yara');
  expect(seen.state).toBe('run');
  expect(far(seen.at, yara.at)).toBeLessThan(1.3);
  await wait(2);
  expect(far(kiala.sees('Yara').at, yara.at)).toBeLessThan(0.05);
  expect(kiala.sees('Yara').state).toBe('stand');
});

test('a coin that two touch together is one person\'s, however slow the network is', async () => {
  for (const delay of [50, 250, 400, 700]) {
    const heard: string[] = [];
    const { phones: [yara, kiala], wait, close } = await play(async ({ open }) => {
      const world = await open({ ...worldOf([{ id: 'm1', piece: 'coin', at: [4, 0, 0], tags: ['moeda'], does: { take: { back: 30 } } }]), starts: [{ at: [0, 0, 0] }, { at: [8, 0, 0] }] }, { together: true });
      world.on('take', 'moeda', (who) => {
        heard.push(who.name);
        world.add('total', 1);
        who.add('pontos', 5);
      });
    }, ['Yara', 'Kiala'], { network: { delay } });
    await wait(1);
    yara.go([4, 0]);
    kiala.go([4, 0]);
    let gone = 0;
    for (let i = 0; i < 60 && !gone; i++) {
      await wait(1 / 30);
      if (Math.abs(kiala.at[0] - 4) < 0.6) gone = kiala.world.find('m1')!.there ? -1 : 1;
    }
    // Whoever touched it does not wait to see it go.
    expect(gone, `${delay} ms`).toBe(1);
    await wait(4);
    expect(heard, `${delay} ms`).toHaveLength(1);
    expect([yara.get('moedas') + kiala.get('moedas'), yara.get('pontos') + kiala.get('pontos')], `${delay} ms`).toEqual([1, 5]);
    expect([yara.world.get('total'), kiala.world.get('total')]).toEqual([1, 1]);
    close();
  }
});

test('what one phone does for all is done once, also while that phone is off the network', async () => {
  const { phones: [yara, kiala], wait } = await play(async ({ open }) => {
    const world = await open(worldOf([]), { together: true });
    world.each(2, () => {
      world.add('ondas', 1);
      world.spawn({ piece: 'coin', at: [20, 1, 20] });
    });
  }, ['Yara', 'Kiala'], { network: { delay: 80 } });
  await wait(6.5);
  yara.falls(10);
  await wait(1);
  expect([yara.world.isHost, kiala.world.isHost]).toEqual([false, true]);
  // On the phone that fell the game goes on for whoever plays there.
  yara.go([5, 5]);
  await wait(13);
  expect(far(yara.at, [5, 0, 5])).toBeLessThan(0.6);
  expect([yara.world.isHost, kiala.world.isHost]).toEqual([true, false]);
  const due = Math.floor(kiala.world.time / 2);
  for (const p of [yara, kiala]) {
    expect(p.world.get('ondas')).toBeGreaterThanOrEqual(due - 1);
    expect(p.world.get('ondas')).toBeLessThanOrEqual(due);
    expect(p.world.things.length).toBe(p.world.get('ondas'));
  }
});

test('a coin that is touched off the network is settled when one is back on it', async () => {
  const { phones: [yara, kiala], wait } = await two([{ id: 'm1', piece: 'gem', at: [0, 0, 4] }, { id: 'm2', piece: 'gem', at: [3, 0, 4] }]);
  await wait(0.5);
  kiala.falls(6);
  kiala.go([3, 4]);
  await wait(2);
  expect([kiala.world.find('m2')!.there, kiala.get('joias')]).toEqual([false, 0]);
  await wait(6);
  expect([kiala.get('joias'), yara.sees('Kiala').get('joias'), yara.world.find('m2')!.there]).toEqual([1, 1, false]);
});

test('if the phone that decides leaves with the question, the next one answers', async () => {
  const { phones: [yara, kiala, zuri], wait } = await play(async ({ open }) => void (await open(worldOf([{ id: 'm1', piece: 'gem', at: [3, 0, 4] }]), { together: true })), ['Yara', 'Kiala', 'Zuri'], { network: { delay: 300 } });
  await wait(1);
  kiala.go([3, 4]);
  for (let i = 0; i < 60 && kiala.world.find('m1')!.there; i++) await wait(1 / 30);
  yara.leaves();
  expect(kiala.get('joias')).toBe(0);
  await wait(2);
  expect(kiala.get('joias')).toBe(1);
  expect(zuri.sees('Kiala').get('joias')).toBe(1);
  expect(zuri.world.find('m1')!.there).toBe(false);
});

test('a coin is taken by whoever gets there, once, and is gone for all', async () => {
  const { phones: [yara, kiala], wait } = await two([{ id: 'm1', piece: 'coin', at: [0, 0, 4], tags: ['moeda'], does: { take: { back: 3 } } }], (world) => {
    world.on('take', 'moeda', (who) => who.say('+1'));
  });
  yara.go([0, 6]);
  await wait(1.5);
  expect(yara.get('moedas')).toBe(1);
  expect(kiala.sees('Yara').get('moedas')).toBe(1);
  expect(kiala.get('moedas')).toBe(0);
  expect(kiala.world.find('m1')!.there).toBe(false);
  expect(yara.points).toEqual({ moedas: 1 });
  expect(kiala.said).toEqual([{ who: 'Yara', words: '+1' }]);
  await wait(3);
  expect(kiala.world.find('m1')!.there).toBe(true);
  expect(yara.world.find('m1')!.there).toBe(true);
});

test('two who take the same coin in the same moment: one has it, on both phones', async () => {
  for (const seed of [1, 2, 3, 4]) {
    const taken: string[] = [];
    const { phones: [yara, kiala], wait } = await play(
      async ({ open }) => {
        const world = await open(worldOf([{ id: 'm1', piece: 'coin', at: [1.5, 0, 5] }], { starts: [{ at: [-1.5, 0, 5] }, { at: [4.5, 0, 5] }] }), { together: true });
        world.on('take', (who) => void taken.push(who.name));
      },
      ['Yara', 'Kiala'],
      { seed, network: { delay: 60, jitter: 40 } },
    );
    await wait(0.3);
    yara.go([4.5, 5]);
    kiala.go([-1.5, 5]);
    await wait(2);
    expect(yara.get('moedas') + kiala.get('moedas')).toBe(1);
    expect(yara.sees('Kiala').get('moedas')).toBe(kiala.get('moedas'));
    expect(kiala.sees('Yara').get('moedas')).toBe(yara.get('moedas'));
    expect(taken.length).toBe(1);
  }
});

test('what the code changes on one phone is seen on the other, and nothing happens twice', async () => {
  let ticks = 0;
  const { phones: [yara, kiala], wait } = await two([{ id: 'c', piece: 'crate', at: [0, 0, 20], name: 'caixa' }], (world) => {
    world.set('ronda', 1);
    world.each(1, () => {
      ticks++;
      world.add('segundos');
      if (world.get('segundos') === 2) world.spawn({ piece: 'gem', at: [5, 0, 5], tags: ['extra'] });
      if (world.get('segundos') === 3) world.find('caixa')!.hide();
    });
  });
  await wait(4.2);
  expect(ticks).toBeGreaterThanOrEqual(3);
  expect(ticks).toBeLessThanOrEqual(5);
  for (const phone of [yara, kiala]) {
    expect(phone.world.get('segundos')).toBe(ticks);
    expect(phone.world.get('ronda')).toBe(1);
    expect(phone.world.all('extra').length).toBe(1);
    expect(phone.world.find('caixa')!.there).toBe(false);
  }
});

test('whoever comes in the middle finds things as they are', async () => {
  const { phones, wait, joins } = await two([
    { id: 'm1', piece: 'gem', at: [0, 0, 4] },
    { id: 'm2', piece: 'gem', at: [0, 0, 30] },
    { id: 'p1', piece: 'pad.round', at: [10, 1, 0], does: { move: { by: [0, 3, 0], in: 2 } } },
  ], (world) => {
    world.set('pontos', 0);
    world.on('take', () => world.add('pontos', 5));
  });
  const [yara] = phones;
  yara.go([0, 6]);
  // Long enough for what is gone for good to be only one bit in a list.
  await wait(6);
  expect(yara.world.room!.all()['t.m1']).toBeUndefined();
  const zuri = await joins('Zuri');
  await wait(0.5);
  expect(zuri.world.find('m1')!.there).toBe(false);
  expect(zuri.world.find('m2')!.there).toBe(true);
  expect(zuri.world.get('pontos')).toBe(5);
  expect(zuri.sees('Yara').get('joias')).toBe(1);
  expect(far(zuri.sees('Yara').at, yara.at)).toBeLessThan(0.05);
  expect(zuri.world.find('p1')!.at[1]).toBeCloseTo(yara.world.find('p1')!.at[1], 2);
  expect(zuri.world.people.length).toBe(3);
});

test('what one does to the other happens on the other', async () => {
  const { phones: [yara, kiala], wait } = await two([]);
  await wait(0.5);
  yara.sees('Kiala').add('vidas', 3);
  // At once where it was said.
  expect(yara.sees('Kiala').get('vidas')).toBe(3);
  yara.sees('Kiala').push([0, 10, 0]);
  await wait(0.35);
  expect(kiala.get('vidas')).toBe(3);
  expect(kiala.at[1]).toBeGreaterThan(0.5);
  await wait(1.5);
  yara.sees('Kiala').put([10, 0, 10]);
  await wait(0.5);
  expect(far(kiala.at, [10, 0, 10])).toBeLessThan(0.1);
  expect(far(yara.sees('Kiala').at, [10, 0, 10])).toBeLessThan(0.1);
  yara.sees('Kiala').tell('Só para ti');
  await wait(0.2);
  expect(kiala.read).toContain('Só para ti');
  expect(yara.read).not.toContain('Só para ti');
});

test('a ball kicked by one goes the same way on both, and rests at the same place', async () => {
  const { phones: [yara, kiala], wait } = await two([{ id: 'b', piece: 'ball.beach', at: [0, 1, 4], still: false }], () => {}, { network: { delay: 60, jitter: 20 } });
  await wait(1.5);
  yara.go([0, 9]);
  await wait(1.2);
  expect(far(yara.world.find('b')!.at, kiala.world.find('b')!.at)).toBeLessThan(1);
  await wait(12);
  const [a, b] = [yara.world.find('b')!.at, kiala.world.find('b')!.at];
  expect(a[2]).toBeGreaterThan(6);
  expect(far(a, b)).toBeLessThan(0.02);
  // And then the other one kicks it back.
  kiala.go([a[0], a[2] + 4]);
  await wait(3);
  kiala.go('b');
  await wait(3);
  kiala.stop();
  await wait(12);
  expect(far(yara.world.find('b')!.at, kiala.world.find('b')!.at)).toBeLessThan(0.02);
});

test('whoever decides leaves, and the world goes on', async () => {
  const { phones: [yara, kiala], wait } = await two([], (world) => {
    world.each(0.5, () => world.add('t'));
    world.on('leave', (who) => world.set('foi', who.name));
  });
  await wait(2);
  expect(yara.world.isHost).toBe(true);
  yara.leaves();
  await wait(0.5);
  const before = kiala.world.get('t');
  await wait(2);
  expect(kiala.world.isHost).toBe(true);
  expect(kiala.world.get('t')).toBeGreaterThanOrEqual(before + 3);
  expect(kiala.world.people.length).toBe(1);
  expect(kiala.world.get('foi', '')).toBe('Yara');
});

test('somebody whose network falls is there, faded, and goes on when it is back', async () => {
  const { phones: [yara, kiala], wait } = await two([]);
  yara.go([0, 20]);
  await wait(0.6);
  yara.falls(3);
  await wait(1);
  expect(kiala.sees('Yara').away).toBe(true);
  await wait(3);
  expect(kiala.sees('Yara').away).toBe(false);
  expect(far(kiala.sees('Yara').at, yara.at)).toBeLessThan(0.1);
});

test('eight phones on a bad network see each other where they are', async () => {
  const names = ['Yara', 'Kiala', 'Zuri', 'Nzinga', 'Ary', 'Lueji', 'Bento', 'Dala'];
  const { phones, wait } = await play(worldOf([{ id: 'p', piece: 'pad.round', at: [0, 0.5, 0], does: { move: { by: [6, 0, 0], in: 4 } } }]), names, { network: { delay: 90, jitter: 60, loss: 4 } });
  phones.forEach((p: Phone, i) => p.go([Math.sin(i) * 12, Math.cos(i) * 12]));
  await wait(5);
  for (const a of phones) for (const b of phones) if (a !== b) expect(far(a.sees(b.name).at, b.at)).toBeLessThan(0.12);
}, 30000);

test('alone it is all the same', async () => {
  const { phones: [yara], wait } = await play(async ({ open }) => {
    const world = await open(worldOf([{ id: 'm1', piece: 'coin', at: [0, 0, 3] }]));
    world.on('take', () => world.add('total'));
    world.each(1, () => world.add('s'));
  });
  yara.go([0, 5]);
  await wait(2.1);
  expect(yara.get('moedas')).toBe(1);
  expect(yara.world.get('total')).toBe(1);
  expect(yara.world.get('s')).toBe(2);
  expect(yara.world.room).toBeNull();
});
