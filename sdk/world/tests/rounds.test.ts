import { expect, test } from 'bun:test';
import type { Bot, Rounds, World } from '../src/api';
import { play } from '../src/testing';

const far = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const file = (things: object[] = []) => ({ format: 'zwo.world', version: 1, name: 'x', land: { side: 80, cells: 16 }, starts: [{ at: [0, 0, 0], turn: 0 }, { at: [3, 0, 0], turn: 0 }], things });
const raceOf = (how: object, seen: { starts: number; ends: string[][]; rounds: Rounds[] }, things = [{ id: 'f', piece: 'gate.finish', at: [0, 0, 14] }]) => async ({ open }: { open: (f: unknown, h: object) => Promise<World> }) => {
  const world = await open(file(things), { together: true });
  const race = world.rounds(how);
  seen.rounds.push(race);
  race.on('start', () => {
    seen.starts++;
    race.gather();
  });
  world.on('finish', (who) => race.arrive(who));
  race.on('end', (places) => {
    seen.ends.push(places.map((p) => p.name));
    world.podium(places);
  });
};

test('a race as the contract writes it: count, run, arrive, places the same for both, and again', async () => {
  const seen = { starts: 0, ends: [] as string[][], rounds: [] as Rounds[] };
  const { phones: [yara, kiala], wait, until } = await play(raceOf({ least: 2, count: 3, lasts: 60, rest: 2 }, seen), ['Yara', 'Kiala'], { network: { delay: 50, jitter: 30 } });
  yara.go([10, 10]);
  await wait(1);
  // It counts, and nobody is let go before the end of it, in a round of a script too.
  expect(far(yara.at, [0, 0, 0])).toBeLessThan(0.6);
  yara.stop();
  expect(seen.rounds.map((r) => r.state)).toEqual(['counting', 'counting']);
  await wait(2.4);
  expect(yara.read.slice(0, 4)).toEqual(['3', '2', '1', '0']);
  expect(kiala.read.slice(0, 4)).toEqual(['3', '2', '1', '0']);
  expect(seen.starts).toBe(1);
  expect(seen.rounds.map((r) => r.state)).toEqual(['playing', 'playing']);
  yara.stop();
  await wait(0.3);
  // Both are back at their own start.
  expect(far(yara.at, [0, 0, 0])).toBeLessThan(0.6);
  expect(far(kiala.at, [3, 0, 0])).toBeLessThan(0.6);
  kiala.go([0, 18]);
  await wait(1);
  yara.go([0, 18]);
  await until(() => seen.ends.length > 0, 12, 'The end');
  await wait(0.3);
  expect(seen.ends).toEqual([['Kiala', 'Yara']]);
  expect(seen.rounds.map((r) => r.places.map((p) => p.name))).toEqual([['Kiala', 'Yara'], ['Kiala', 'Yara']]);
  expect(kiala.read).toContain('1.º');
  expect(yara.read).toContain('2.º');
  yara.stop();
  kiala.stop();
  await wait(6);
  expect(seen.rounds.map((r) => [r.state, r.number])).toEqual([['playing', 2], ['playing', 2]]);
});

test('the first three stand on a podium where the game begins, the others behind it, and it goes away', async () => {
  const seen = { starts: 0, ends: [] as string[][], rounds: [] as Rounds[] };
  const { phones, wait } = await play(raceOf({ least: 4, count: 1, lasts: 3, by: 'golos', rest: 5 }, seen), ['Yara', 'Kiala', 'Zuri', 'Nzinga'], { network: { delay: 60 } });
  const [yara, kiala, zuri, nzinga] = phones;
  await wait(1.6);
  [zuri, yara, nzinga, kiala].forEach((p, i) => p.me.add('golos', 9 - i));
  phones.forEach((p, i) => p.go([20 - i * 9, 20]));
  await wait(1.2);
  phones.forEach((p) => p.stop());
  await wait(3);
  expect(seen.ends).toEqual([['Zuri', 'Yara', 'Nzinga', 'Kiala']]);
  // They look to +z: the first in the middle and highest, the second on the left of whoever looks at them.
  const [a, b, c, d] = ['Zuri', 'Yara', 'Nzinga', 'Kiala'].map((name) => (name === 'Kiala' ? kiala.at : kiala.sees(name).at));
  expect(a[1]).toBeGreaterThan(b[1] + 0.2);
  expect(b[1]).toBeGreaterThan(c[1] + 0.1);
  expect(c[1]).toBeGreaterThan(0.25);
  expect(b[0]).toBeLessThan(a[0] - 1);
  expect(c[0]).toBeGreaterThan(a[0] + 1);
  expect(d[2]).toBeLessThan(a[2] - 2);
  for (const p of phones) expect(far(p.sees('Zuri').at, a)).toBeLessThan(0.1);
  // Up there they may jump and nothing else.
  zuri.go([9, 9]);
  await wait(1);
  expect(far(zuri.at, a)).toBeLessThan(0.1);
  expect(phones.map((p) => p.world.things.length)).toEqual([4, 4, 4, 4]);
  await wait(3);
  expect(seen.rounds[0].state).not.toBe('over');
  expect(phones.map((p) => p.world.things.length)).toEqual([1, 1, 1, 1]);
});

test('it waits for enough people, and says how many are missing', async () => {
  const seen = { starts: 0, ends: [] as string[][], rounds: [] as Rounds[] };
  const { phones: [yara], wait, joins } = await play(raceOf({ least: 2, count: 1 }, seen), ['Yara']);
  await wait(4);
  expect(seen.rounds[0].state).toBe('waiting');
  expect(yara.read).toContain('Falta uma pessoa');
  await joins('Kiala');
  await wait(1.5);
  expect(seen.rounds.map((r) => r.state)).toEqual(['playing', 'playing']);
});

test('whoever has more when the time is over wins', async () => {
  const seen = { starts: 0, ends: [] as string[][], rounds: [] as Rounds[] };
  const { phones: [yara, kiala], wait } = await play(raceOf({ least: 2, count: 1, lasts: 5, by: 'golos', rest: null }, seen), ['Yara', 'Kiala']);
  await wait(2);
  yara.me.add('golos', 1);
  kiala.me.add('golos', 3);
  expect(seen.rounds[0].left).toBeGreaterThan(3);
  await wait(5);
  expect(seen.ends).toEqual([['Kiala', 'Yara']]);
  await wait(10);
  // Nobody asked for another one.
  expect(seen.rounds[0].state).toBe('over');
});

test('the last one who is not out wins, and the phone that decided may leave in the middle', async () => {
  const seen = { starts: 0, ends: [] as string[][], rounds: [] as Rounds[] };
  const { phones: [yara, kiala, zuri], wait } = await play(raceOf({ least: 3, count: 1, rest: null }, seen), ['Yara', 'Kiala', 'Zuri']);
  await wait(2.5);
  yara.leaves();
  await wait(0.5);
  expect(kiala.world.isHost).toBe(true);
  kiala.me.out();
  await wait(1.2);
  expect(seen.ends).toEqual([['Zuri']]);
  expect(seen.rounds.slice(1).map((r) => r.state)).toEqual(['over', 'over']);
  void zuri;
});

test('a bot goes around a wall, says when it is there, and everybody sees it at the same place', async () => {
  const arrived: string[] = [];
  const bots: Bot[] = [];
  const wall = { id: 'w', piece: 'wall.long', at: [0, 0, 6], size: [3, 2, 1] };
  const { phones: [yara, kiala], wait, until } = await play(
    async ({ open }) => {
      const world = await open(file([wall]), { together: true });
      const tia = world.bot({ name: 'Tia Zita', at: [0, 0, 3], says: 'Olá' });
      bots.push(tia);
      world.set('foi', 0);
      void tia.go([0, 0, 11], { run: true }).then((ok) => arrived.push(`${world.me.name} ${ok}`));
    },
    ['Yara', 'Kiala'],
    { network: { delay: 50 } },
  );
  await until(() => arrived.length === 2, 20, 'The bot');
  expect(arrived.sort()).toEqual(['Kiala true', 'Yara true']);
  expect(far(bots[0].at, [0, 0, 11])).toBeLessThan(0.6);
  await wait(0.5);
  expect(far(bots[1].at, bots[0].at)).toBeLessThan(0.05);
  // Whoever comes near is spoken to, and only on their own phone.
  yara.go([0, 13]);
  await until(() => yara.said.some((s) => s.who === 'Tia Zita'), 12, 'Being spoken to');
  expect(kiala.said).toEqual([]);
});

test('a bot follows whoever pressed it, also when the phone that moved it leaves', async () => {
  const bots: Bot[] = [];
  const { phones: [yara, kiala], wait } = await play(
    async ({ open }) => {
      const world = await open(file(), { together: true });
      const cao = world.bot({ name: 'Cão', at: [3, 0, 3] });
      bots.push(cao);
      cao.on('press', (who) => cao.follow(who, { run: true }));
    },
    ['Yara', 'Kiala'],
    { network: { delay: 50 } },
  );
  await wait(0.5);
  kiala.go([3, 1.9]);
  await wait(1.5);
  expect(kiala.offers).toBe('Falar');
  kiala.press();
  kiala.go([-15, 15]);
  await wait(5);
  expect(far(bots[1].at, kiala.at)).toBeLessThan(2.5);
  yara.leaves();
  kiala.go([15, 15]);
  await wait(7);
  expect(far(bots[1].at, kiala.at)).toBeLessThan(2.5);
});

test('whoever comes later and only watches does not end the round of somebody who plays alone', async () => {
  const seen = { starts: 0, ends: [] as string[][], rounds: [] as Rounds[] };
  const { wait, joins } = await play(
    async ({ open }: { open: (f: unknown, h: object) => Promise<World> }) => {
      const world = await open(file(), { together: true });
      const race = world.rounds({ least: 1, count: 1, lasts: 20, rest: 2 });
      seen.rounds.push(race);
      race.on('start', () => race.gather());
      if (race.state === 'playing') world.me.out();
    },
    ['Yara'],
  );
  await wait(3);
  const late = await joins('Kiala');
  await wait(3);
  expect(late.game.me.isOut).toBe(true);
  expect(seen.rounds.map((r) => r.state)).toEqual(['playing', 'playing']);
  // They are in the next one.
  await wait(18.5);
  expect(seen.rounds[1].state).toBe('playing');
  expect(late.game.me.isOut).toBe(false);
});

test('with time put on it, one arrives with a time and not with a place, which somebody after may still take', async () => {
  const ends: string[][] = [];
  const { phones: [yara, kiala], wait, until } = await play(async ({ open }: { open: (f: unknown, h: object) => Promise<World> }) => {
    const world = await open(file([{ id: 'f', piece: 'gate.finish', at: [0, 0, 14] }]), { together: true });
    const race = world.rounds({ least: 2, count: 1, lasts: 60, rest: 30 });
    world.on('finish', (who) => race.arrive(who, who.name === 'Kiala' ? 30 : 0));
    race.on('end', (places) => ends.push(places.map((p) => p.name)));
  }, ['Yara', 'Kiala'], { network: { delay: 50 } });
  await wait(1.5);
  kiala.go([0, 18]);
  await wait(1.5);
  yara.go([0, 18]);
  await until(() => ends.length > 0, 14, 'The end');
  expect(ends[0]).toEqual(['Yara', 'Kiala']);
  expect(yara.read).toContain('1.º');
  expect(kiala.read).not.toContain('1.º');
});
