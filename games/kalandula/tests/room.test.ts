import { expect, test } from 'bun:test';
import type { World } from '@zwosocial/world';
import { play, type Phone } from '@zwosocial/world/testing';
import { ledge, STRETCHES } from '../src/ledges';
import { runs } from './runs';

const MAIN = `${import.meta.dirname}/../src/main.ts`;
const NAMES = ['Yara', 'Kiala', 'Nzinga', 'Tomás', 'Weza', 'Luena', 'Bento', 'Zola'];
const BAD = { delay: 140, jitter: 110, loss: 0.04 };
const worldOf = (phone: Phone) => phone.game as unknown as World;
const near = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** What everybody has to see the same: the way up, the river and where each one is. */
function same(phones: Phone[]) {
  const [first, ...others] = phones.map(worldOf);
  for (const world of others) {
    expect(world.get('way')).toBe(first.get('way'));
    expect(world.things.filter((t) => t.id.includes('~')).map((t) => t.id).sort()).toEqual(first.things.filter((t) => t.id.includes('~')).map((t) => t.id).sort());
    expect(Math.abs(world.water()! - first.water()!)).toBeLessThan(0.6);
  }
}

test('eight phones with a bad network see the same river, the same way and the same bell', async () => {
  const { phones, wait, close } = await play(MAIN, NAMES, { network: BAD });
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
  for (const phone of phones) for (const name of NAMES) expect(near(phone.sees(name).at, ledge(STRETCHES))).toBeLessThan(9);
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

test('who comes in the middle sees it from above, and is in the next one', async () => {
  const { phones, wait, until, joins, close } = await play(MAIN, ['Yara']);
  await wait(20);
  const late = await joins('Kiala');
  await wait(2);
  expect(late.me.isOut).toBe(true);
  same([phones[0], late]);
  await until(() => !late.me.isOut, 150, 'The next round');
  await wait(1);
  expect(near(late.at, ledge(0))).toBeLessThan(6);
  close();
}, 60000);

test('the river takes nobody out: it throws them back to the last torch that burns', async () => {
  const { phones: [yara], wait, close } = await play(MAIN, ['Yara']);
  await wait(4);
  yara.push(0);
  await wait(4);
  yara.stop();
  await wait(3);
  expect(near(yara.at, ledge(0))).toBeLessThan(4);
  // When the water is over the first torches, to the lowest one above it.
  await wait(60);
  const k = [0, 1, 2, 3, 4, 5, 6].find((n) => near(yara.at, ledge(n)) < 4)!;
  expect(k).toBeGreaterThan(1);
  expect(ledge(k)[1]).toBeGreaterThan(worldOf(yara).water()! - 0.5);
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
