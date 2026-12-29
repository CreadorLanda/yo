import { expect, test } from 'bun:test';
import { ARENA, FROM, HIGH, LOST } from '../src/bairro';
import { opens } from './race';

const BAD = { delay: 140, jitter: 90, loss: 3 };
const near = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test('three friends on a bad network: the same match on every phone, with others in the places that are left', async () => {
  const { phones, wait, until, all, close } = await opens(['Yara', 'Kiala', 'Nzinga'], 5, BAD);
  const [yara, kiala] = phones;
  await until(() => all.every((m) => m.race.state === 'playing'), 12, 'The race');
  // Eight in all, the same ones, whoever moves them.
  for (const m of all) expect(m.bots.map((b) => b.name)).toEqual(['Zeca', 'Nzinga', 'Tchissola', 'Beto', 'Wime']);
  await wait(6);
  for (const m of all.slice(1)) for (const [i, b] of m.bots.entries()) expect(near(b.at, all[0].bots[i].at)).toBeLessThan(5);
  // Kiala is put at the end, and goes through.
  const end = all[1].END;
  kiala.me.put([0, HIGH + 5.5, end - 3]);
  await wait(0.3);
  kiala.go([0, end + 3]);
  await until(() => all.every((m) => m.leg() === 1 && m.race.state === 'over'), 125, 'The end of the race');
  await wait(1);
  expect(kiala.read).toContain('Passou à ronda seguinte Ficam 6');
  // Yara never ran.
  expect(yara.read).toContain('Eliminado Assista até ao fim');
  // The same ones are out on every phone, and six are not.
  const outs = all.map((m) => [...m.world.people, ...m.bots].filter((p) => p.isOut).map((p) => p.name).sort().join());
  expect(new Set(outs).size).toBe(1);
  expect(outs[0].split(',').length).toBe(2);
  expect(yara.me.isOut).toBe(true);
  await until(() => all.every((m) => m.race.state === 'playing'), 14, 'The tin');
  // Up there, and still in it a moment later.
  await wait(0.8);
  expect(kiala.at[1]).toBeGreaterThan(LOST);
  expect(Math.hypot(kiala.at[0] - ARENA.at[0], kiala.at[2] - ARENA.at[2])).toBeLessThan(14);
  // Whoever is out stays out, round after round, until there is a winner. Each round has fewer than the one before.
  const many = [6];
  await until(() => {
    const over = !!all[0].world.get('won', null);
    if (!over) expect(yara.me.isOut).toBe(true);
    const left = [...all[0].world.people, ...all[0].bots].filter((p) => !p.isOut).length;
    if (!over && all[0].race.state === 'playing' && left < many[many.length - 1]) many.push(left);
    return all.every((m) => !!m.world.get('won', null));
  }, 330, 'Somebody won');
  expect(many.length).toBeGreaterThan(2);
  expect(yara.read.filter((w) => w.startsWith('Eliminado')).length).toBe(1);
  const won = all.map((m) => m.world.get<{ name: string } | null>('won', null)!.name);
  expect(new Set(won).size).toBe(1);
  // And it begins again, with everybody.
  await until(() => all.every((m) => m.leg() === 0 && m.race.state === 'playing'), 20, 'Another match');
  await wait(0.6);
  for (const m of all)
    for (const p of [...m.world.people, ...m.bots]) {
      expect(p.isOut).toBe(false);
      // From the very beginning, and not from the last place that they had got to.
      expect(p.at[2]).toBeLessThan(FROM + 8);
    }
  close();
}, 180_000);

test('a dive throws a friend over, on both phones', async () => {
  const { phones, wait, until, all, close } = await opens(['Yara', 'Kiala'], 3, { delay: 110, jitter: 40 });
  const [yara, kiala] = phones;
  await until(() => all.every((m) => m.race.state === 'playing'), 12, 'The race');
  const y = HIGH + 5.5,
    z = all[0].END + 2;
  yara.me.put([-5, y, z - 4], 0);
  kiala.me.put([-5, y, z], 0);
  await wait(0.8);
  const seen = new Set<string>();
  const from = [...kiala.at];
  yara.push(0);
  await wait(0.28);
  yara.button('Mergulhar');
  for (let t = 0; t < 1.6; t += 0.05) {
    await wait(0.05);
    seen.add(kiala.me.state);
    seen.add(`y:${yara.sees('Kiala').state}`);
  }
  expect(seen).toContain('tumble');
  expect(seen).toContain('y:tumble');
  expect(kiala.at[2] - from[2]).toBeGreaterThan(1.5);
  yara.stop();
  await wait(1.2);
  expect(kiala.me.state).toBe('stand');
  close();
}, 30_000);

test('the one who decides leaves in the middle, and the match goes on for the others; and who comes late watches', async () => {
  const { phones, wait, until, all, joins, close } = await opens(['Yara', 'Kiala', 'Weza'], 9, { delay: 90, jitter: 30 });
  await until(() => all.every((m) => m.race.state === 'playing'), 12, 'The race');
  await wait(8);
  phones[0].leaves();
  await wait(2);
  const left = all.slice(1);
  expect(left.filter((m) => m.world.isHost).length).toBe(1);
  // Those who play by themselves go on, moved by another phone now.
  const was = left[0].bots.map((b) => b.at[2]);
  await wait(3);
  expect(left[0].bots.some((b, i) => Math.abs(b.at[2] - was[i]) > 3)).toBe(true);
  const late = await joins('Zola');
  await wait(1.5);
  expect(late.me.isOut).toBe(true);
  await until(() => left.every((m) => !!m.world.get('won', null)), 420, 'Somebody won');
  await until(() => !late.me.isOut, 20, 'Zola plays');
  close();
}, 180_000);
