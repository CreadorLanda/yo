/** What went wrong once: friends who come and go at the worst moment, and phones that say what they should not. */
import { expect, test } from 'bun:test';
import { ARENA, FROM, HIGH, LOST } from '../src/bairro';
import { opens } from './race';

const NET = { delay: 110, jitter: 40 };
type Open = Awaited<ReturnType<typeof opens>>;
const flat = (at: readonly number[], x: number, z: number) => Math.hypot(at[0] - x, at[2] - z);
/** Straight to the tin: those who play are put at the end of the race, one after the other. */
async function toTheTin({ phones, all, until, wait }: Open) {
  const from = all[0].leg();
  await until(() => all.every((m) => m.race.state === 'playing'), 12, 'The race');
  await wait(1.2);
  for (const p of phones) {
    p.me.put([0, HIGH + 5.5, all[0].END - 2.5]);
    await wait(0.3);
    p.go([0, all[0].END + 3]);
    await wait(0.8);
  }
  await until(() => all.every((m) => m.leg() === from + 1), 120, 'The end of the race');
  phones.forEach((p) => p.stop());
}

test('whoever was second is on the podium, though they had got far in the race', async () => {
  const it = await opens(['Yara', 'Kiala'], 4, NET);
  const { phones: [yara, kiala], all, until, wait } = it;
  await toTheTin(it);
  await until(() => all.every((m) => m.race.state === 'playing'), 14, 'The final');
  // Those who play by themselves go first, then Kiala.
  await wait(1);
  for (const b of all[0].bots) if (!b.isOut) b.put([ARENA.at[0], LOST - 1, ARENA.at[2]]);
  // Four go on, and those who fell first are not among them.
  await until(() => all.every((m) => m.leg() === 2 && m.race.state === 'playing'), 30, 'They run again');
  await toTheTin(it);
  await until(() => all.every((m) => m.leg() === 3 && m.race.state === 'playing'), 14, 'The final');
  await wait(0.8);
  kiala.me.put([ARENA.at[0], LOST - 1, ARENA.at[2]]);
  await until(() => all.every((m) => !!m.world.get('won', null)), 10, 'Somebody won');
  await wait(2);
  expect(all[1].world.get<{ name: string }>('won', { name: '' }).name).toBe('Yara');
  for (const p of [yara, kiala]) expect(flat(p.at, 0, FROM - 1.6)).toBeLessThan(5);
  it.close();
}, 60_000);

test('somebody who comes to one who was alone plays with them at once', async () => {
  const it = await opens(['Yara'], 7, NET);
  await it.until(() => it.all[0].race.state === 'playing', 12, 'The race');
  await it.wait(10);
  const kiala = await it.joins('Kiala');
  await it.wait(1);
  await it.until(() => it.all.every((m) => m.race.state === 'playing'), 12, 'Another race, for both');
  await it.wait(0.5);
  for (const m of it.all) expect(m.world.people.map((p) => p.isOut)).toEqual([false, false]);
  expect(kiala.at[2]).toBeLessThan(FROM + 8);
  expect(it.all[0].bots.length).toBe(6);
  it.close();
}, 30_000);

test('nobody dives before the count ends', async () => {
  const it = await opens(['Yara'], 2);
  await it.wait(1);
  expect(it.all[0].race.state).toBe('counting');
  const z = it.phones[0].at[2];
  it.phones[0].button('Mergulhar');
  await it.wait(0.8);
  expect(it.phones[0].at[2]).toBeCloseTo(z, 1);
  it.close();
});

test('whoever comes between the race and the final watches it, and did not fall', async () => {
  const it = await opens(['Yara', 'Kiala', 'Weza'], 6, NET);
  await toTheTin(it);
  await it.wait(2);
  const late = await it.joins('Zola');
  await it.until(() => it.all[0].race.state === 'playing', 14, 'The final');
  await it.wait(1.5);
  expect(late.me.isOut).toBe(true);
  expect(late.read.some((w) => w.startsWith('Caiu'))).toBe(false);
  expect(late.read).toContain('Entra na próxima partida');
  it.close();
}, 60_000);

test('the host leaves as the final counts: the others are up there all the same', async () => {
  const it = await opens(['Yara', 'Kiala', 'Weza'], 8, NET);
  await toTheTin(it);
  await it.until(() => it.all[0].race.state === 'counting', 12, 'The count');
  it.phones[0].leaves();
  const left = it.all.slice(1);
  await it.until(() => left.every((m) => m.race.state === 'playing'), 8, 'The final');
  await it.wait(0.7);
  const host = left.find((m) => m.world.isHost)!;
  const standing = [...host.world.people, ...host.bots].filter((p) => !p.isOut);
  expect(standing.length).toBeGreaterThanOrEqual(4);
  for (const p of standing) expect(flat(p.at, ARENA.at[0], ARENA.at[2])).toBeLessThan(16);
  for (const m of left) expect(m.world.find('espera0')!.there).toBe(false);
  it.close();
}, 60_000);

test('a phone that writes what cannot be stops nobody', async () => {
  const it = await opens(['Yara', 'Kiala'], 3, NET);
  const { all, until, wait } = it;
  await until(() => all.every((m) => m.race.state === 'playing'), 12, 'The race');
  const bad = all[1].world;
  bad.set('stage', 'x');
  bad.set('goes', 0);
  await wait(1);
  expect(all[0].stage()).toBe('race');
  bad.room!.set('r.0', { s: 'over', n: 1_000_000, at: 0, end: 0 });
  await until(() => all.every((m) => m.race.state === 'playing' && m.race.number < 1000), 25, 'Another round');
  it.close();
}, 40_000);
