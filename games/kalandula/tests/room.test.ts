import { beforeEach, expect, test } from 'bun:test';
import type { World } from '@zwosocial/world';
import { play, type Phone } from '@zwosocial/world/testing';
import { COSTS, ledge, LASTS, lowest, river, STRETCHES } from '../src/ledges';
import { runs } from './runs';

/** The same luck each time, or a way that fails could never be seen again. SEED=7 is another one. */
beforeEach(() => {
  let s = Number(process.env.SEED ?? 1);
  Math.random = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32;
});

const MAIN = `${import.meta.dirname}/../src/main.ts`;
const NAMES = ['Yara', 'Kiala', 'Nzinga', 'Tomás', 'Weza', 'Luena', 'Bento', 'Zola'];
const BAD = { delay: 140, jitter: 110, loss: 4 };
const worldOf = (phone: Phone) => phone.game as unknown as World;
/** The round of the game itself: `world.rounds()` in a test would make another one. */
const roundOf = (phone: Phone) => (phone.game as unknown as { rounds_: { state: string; number: number }[] }).rounds_[0];
const near = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** What everybody has to see the same: the way up and the river, which nobody compares while it runs out in three seconds. */
function same(phones: Phone[]) {
  const [first, ...others] = phones.map(worldOf);
  for (const world of others) {
    expect(world.get('way')).toBe(first.get('way'));
    expect(world.things.filter((t) => t.id.includes('~')).map((t) => t.id).sort()).toEqual(first.things.filter((t) => t.id.includes('~')).map((t) => t.id).sort());
    if (first.get('playing') !== first.get('over') && world.get('playing') === first.get('playing')) expect(Math.abs(world.water()! - first.water()!)).toBeLessThan(0.6);
  }
}

test('eight phones with a bad network see the same river, the same way and the same bell', async () => {
  const { phones, wait, until, close } = await play(MAIN, NAMES, { network: BAD });
  await wait(5);
  same(phones);
  const all = Promise.all(phones.map((phone, k) => runs(phone, wait, k % 2 ? 'via' : 'atalho', 140)));
  await all;
  await wait(1);
  same(phones);
  for (const phone of phones) expect(phone.get('ms')).toBeGreaterThan(25000);
  // Everybody got up, so it is over at once, and each phone says it in the same words.
  await wait(2);
  for (const phone of phones) expect(phone.read.some((w) => w.startsWith('Subimos todos'))).toBe(true);
  // In a crowd somebody may be nudged over the edge, and the river throws them back up: in the end all of them are there.
  await until(() => phones.every((phone) => NAMES.every((name) => near(phone.sees(name).at, ledge(STRETCHES)) < 9)), 5, 'Everybody by the bell, on every phone');
  // And another one begins, by another way.
  const was = worldOf(phones[0]).get('way');
  await wait(12);
  same(phones);
  expect(worldOf(phones[3]).get('way')).not.toBe(was);
  expect(near(phones[2].at, ledge(0))).toBeLessThan(6);
  close();
}, 120000);

test('whose network falls comes back to the same river, and when the host leaves it goes on rising', async () => {
  const { phones, wait, close } = await play(MAIN, NAMES.slice(0, 4), { network: BAD });
  await wait(20);
  phones[2].falls(8);
  await wait(3);
  const high = worldOf(phones[1]).water()!;
  phones[0].leaves();
  await wait(20);
  const left = phones.slice(1);
  same(left);
  expect(worldOf(left[0]).water()!).toBeGreaterThan(high + 4);
  close();
}, 60000);

test('who comes when somebody is on their way sees it from above, reads when they play, and is in the next one', async () => {
  const { phones, wait, until, joins, close } = await play(MAIN, ['Yara']);
  await wait(20);
  phones[0].me.set('ledge', 1);
  await wait(0.3);
  const late = await joins('Kiala');
  await wait(2);
  expect(late.me.isOut).toBe(true);
  expect(late.read).toContain('Entra na próxima ronda');
  same([phones[0], late]);
  await until(() => !late.me.isOut, 150, 'The next round');
  await wait(1);
  expect(near(late.at, ledge(0))).toBeLessThan(6);
  // The river is gone from there by then.
  expect(worldOf(late).water()!).toBeLessThan(-0.9);
  close();
}, 60000);

test('the river takes nobody out: it throws them back to the last torch that burns', async () => {
  const { phones: [yara], wait, close } = await play(MAIN, ['Yara']);
  await wait(4);
  // In the middle of the river, and not over the edge: on some ways there is a stone there, and hands that hold on to it.
  yara.me.put([0, 0, 0]);
  await wait(4);
  expect(near(yara.at, ledge(0))).toBeLessThan(4);
  // When the water is over the first torches, to the lowest one above it.
  await wait(60);
  const k = [0, 1, 2, 3, 4, 5, 6].find((n) => near(yara.at, ledge(n)) < 4)!;
  expect(k).toBeGreaterThan(1);
  expect(ledge(k)[1]).toBeGreaterThan(worldOf(yara).water()! - 0.5);
  close();
}, 60000);

test('to fall is never the quick way up', () => {
  // The quickest that anybody can be at the bell by falling: carried to each torch as soon as the river lets go of the one below.
  for (let to = 1; to < STRETCHES; to++) {
    let t = 0;
    while (lowest(river(t)) < to) t += 0.1;
    // Whoever plays for the first time climbs a stretch in about as long as the river does, and sets off at once.
    const [falling, climbing] = [t + to * COSTS, ((LASTS - 7) / STRETCHES) * to];
    expect(falling, `torch ${to}`).toBeGreaterThan(climbing);
  }
});

test('whoever falls goes back to the torch that they reached, and pays for each one that the river gives them', async () => {
  const { phones: [yara], wait, close } = await play(MAIN, ['Yara']);
  await wait(5);
  const on = async (k: number) => {
    const [x, y, z] = ledge(k);
    yara.me.put([x, y + 0.1, z]);
    await wait(0.5);
  };
  const falls = async () => {
    yara.me.put([0, 0, 0]);
    await wait(4);
  };
  // Two torches up, and both over the water: nothing to pay.
  await on(2);
  expect(yara.get('ledge')).toBe(2);
  await falls();
  expect([near(yara.at, ledge(2)) < 4, yara.get('late')]).toEqual([true, 0]);
  // The river goes over the second one. The third is a gift, and it has its price.
  while (lowest(worldOf(yara).water()!) < 3) await wait(0.5);
  await falls();
  expect([near(yara.at, ledge(3)) < 4, yara.get('ledge'), yara.get('late')]).toEqual([true, 3, COSTS]);
  expect(yara.read.some((w) => w.includes(`+${COSTS} s`))).toBe(true);
  // From there again, with the third over the water: back to it, and it costs no more.
  await falls();
  expect([near(yara.at, ledge(3)) < 4, yara.get('late')]).toEqual([true, COSTS]);
  // And it is in the time that they get at the bell.
  const [x, y, z] = ledge(STRETCHES);
  const t = LASTS - (roundOf(yara) as unknown as { left: number }).left;
  yara.me.put([x, y + 0.1, z]);
  await wait(1);
  expect(Number(yara.get('ms')) / 1000 - t).toBeGreaterThan(COSTS - 0.5);
  expect(Number(yara.get('ms')) / 1000 - t).toBeLessThan(COSTS + 1.5);
  close();
}, 60000);

test('with friends, who climbed is before who was carried, though they arrive later', async () => {
  const { phones, wait, until, close } = await play(MAIN, ['Yara', 'Kiala']);
  await wait(6);
  const [yara, kiala] = phones;
  const [x, y, z] = ledge(STRETCHES);
  const bell: [number, number, number] = [x, y + 0.1, z];
  // Kiala is there first, but the river gave them two stretches.
  kiala.me.add('late', 2 * COSTS);
  kiala.me.put(bell);
  await wait(3);
  yara.me.put(bell);
  await until(() => phones.every((p) => roundOf(p).state === 'over'), 10, 'The end');
  await wait(0.5);
  for (const phone of phones) expect((roundOf(phone) as unknown as { places: { name: string }[] }).places.map((p) => p.name)).toEqual(['Yara', 'Kiala']);
  close();
}, 60000);

test('alone, the best run goes up beside them', async () => {
  const { phones: [yara], wait, close } = await play(MAIN, ['Yara']);
  await wait(3.5);
  await runs(yara, wait, 'via');
  expect(yara.get('ms')).toBeGreaterThan(25000);
  await wait(13);
  expect((worldOf(yara) as unknown as { ghosts: Set<unknown> }).ghosts?.size ?? 0).toBe(1);
  close();
}, 60000);

test('while nobody is past the first torch, whoever comes just plays', async () => {
  const { wait, joins, close } = await play(MAIN, ['Yara']);
  await wait(11);
  const late = await joins('Kiala');
  await wait(1);
  expect([late.me.isOut, near(late.at, ledge(0)) < 6]).toEqual([false, true]);
  late.push(0);
  await wait(1);
  expect(near(late.at, ledge(0))).toBeGreaterThan(2);
  close();
}, 60000);

test('whoever comes back after a round ended without them is not carried to the bell of the next one', async () => {
  const { phones, wait, close } = await play(MAIN, NAMES.slice(0, 3), { network: { delay: 80 } });
  await wait(127);
  const weza = phones[2];
  weza.falls(43);
  await wait(43);
  const before = weza.read.length;
  await wait(8);
  const world = worldOf(weza);
  expect([roundOf(weza).state, world.get('playing')]).toEqual(['playing', 2]);
  expect(weza.read.slice(before).filter((w) => /ganhou|chegou|Chegaste/.test(w))).toEqual([]);
  expect([weza.get('ms'), near(weza.at, ledge(STRETCHES)) > 9]).toEqual([0, true]);
  close();
}, 120000);

test('who comes after a round was not in it, and is told nothing of it', async () => {
  const { phones, wait, until, joins, close } = await play(MAIN, ['Yara', 'Kiala']);
  await wait(4);
  await Promise.all(phones.map((p) => runs(p, wait, 'via')));
  await until(() => phones.every((p) => p.read.some((w) => w.startsWith('Subimos todos'))), 10, 'The end');
  await wait(4);
  const zuri = await joins('Zuri');
  await wait(1.5);
  expect(zuri.read.filter((w) => /ganhou|Subimos|chegou/.test(w))).toEqual([]);
  expect(zuri.me.isOut).toBe(false);
  close();
}, 120000);

test('the best run of the day stays when one gets up by the way of a friend', async () => {
  const { phones: [yara], wait, until, close } = await play(MAIN, ['Yara']);
  const world = worldOf(yara);
  const ghosts = () => (world as unknown as { ghosts: Set<unknown> }).ghosts?.size ?? 0;
  const plays = (n: number) => until(() => world.get('playing') === n && roundOf(yara).state === 'playing', 30, `Round ${n}`);
  await plays(1);
  await runs(yara, wait, 'via');
  await plays(2);
  await wait(0.2);
  expect(ghosts()).toBe(1);
  world.set('way', 12345);
  await wait(0.5);
  await runs(yara, wait, 'via');
  await plays(3);
  await wait(0.2);
  expect(ghosts()).toBe(1);
  close();
}, 120000);

test('alone, there is time to tell friends: until one goes on', async () => {
  const { phones: [yara], wait, until, close } = await play(MAIN, ['Yara']);
  const tells = () => [...yara.buttons.values()].includes('Partilhar');
  await wait(4);
  expect(tells()).toBe(false);
  await runs(yara, wait, 'atalho');
  yara.stop();
  await wait(1);
  expect(tells()).toBe(true);
  await until(() => worldOf(yara).get('playing') === 2, 30, 'The next round');
  await wait(3);
  expect(tells()).toBe(true);
  yara.push(0);
  await wait(0.5);
  expect(tells()).toBe(false);
  close();
}, 120000);

test('nobody runs before the count is over', async () => {
  const { phones: [yara], wait, close } = await play(MAIN, ['Yara']);
  const at = yara.at;
  yara.push(90);
  await wait(2.5);
  expect(near(yara.at, at)).toBeLessThan(1);
  close();
});
