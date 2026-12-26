import { expect, test } from 'bun:test';
import type { Rounds, World } from '../src/api';
import type { Rules } from '../src/format';
import { play, type Phone, type PlayHow } from '../src/testing';

/**
 * A game with nothing written: a world file with rules in it, and whoever plays. The ground is flat, there are three coins, a finish 14 m
 * ahead, and a place on the left where whoever goes falls out of the world.
 */
const THINGS = [
  { id: 'm1', piece: 'coin', at: [0, 0, 5], does: { take: { gives: { moedas: 1 } } } },
  { id: 'm2', piece: 'coin', at: [0, 0, 7], does: { take: { gives: { moedas: 1 } } } },
  { id: 'm3', piece: 'coin', at: [3, 0, 5], does: { take: { gives: { moedas: 1 } } } },
  { id: 'v', piece: 'heart', at: [6, 0, 5] },
  { id: 'c', piece: 'gate.check', at: [0, 0, 10] },
  { id: 'f', piece: 'gate.finish', at: [0, 0, 14] },
  { id: 'd', piece: 'door.slide', at: [20, 0, 20], name: 'porta' },
];
const worldOf = (rules: Rules | undefined, things: object[] = THINGS) => ({ format: 'zwo.world', version: 1, land: { side: 80, cells: 16 }, starts: [0, 3, 6, 9].map((x) => ({ at: [x, 0, 0], turn: 0 })), things, ...(rules ? { rules } : {}) });
const NAMES = ['Yara', 'Kiala', 'Zuri', 'Nzinga'];
async function game(rules: Rules, many: number, { script, ...how }: PlayHow & { script?: (world: World) => void } = {}) {
  const t = await play(async ({ open }) => {
    const world = await open(worldOf(rules), { together: true });
    script?.(world);
  }, NAMES.slice(0, many), { network: { delay: 50 }, ...how });
  const round = (p: Phone) => p.world.rounds();
  const states = () => t.phones.map((p) => round(p).state);
  /** Out of the world, on their own feet. */
  const falls = async (p: Phone) => {
    p.me.put([p.at[0], -60, p.at[2]]);
    await t.wait(0.6);
  };
  return { ...t, round, states, falls, until: (state: Rounds['state'], seconds = 20) => t.until(() => states().every((s) => s === state), seconds, state) };
}
const near = (p: Phone, x: number, z: number) => Math.hypot(p.at[0] - x, p.at[2] - z) < 0.6;

test('first: a race with one sentence, from the count to the podium and to the next one', async () => {
  const { phones: [yara, kiala], phones, wait, until, round } = await game({ wins: { who: 'first' }, round: { least: 2, rest: 3 } }, 2);
  // Whoever ran ahead is at the start when it counts, and there they wait.
  yara.go([10, 20]);
  await until('counting');
  await wait(1);
  expect([near(yara, 0, 0), near(kiala, 3, 0)]).toEqual([true, true]);
  expect(yara.read).toContain('Ganha quem chegar primeiro');
  await until('playing');
  expect(round(yara).left).toBeGreaterThan(115);
  yara.stop();
  kiala.go([0, 18]);
  await wait(1.5);
  yara.go([0, 18]);
  await until('over');
  await wait(0.5);
  for (const p of phones) expect(round(p).places.map((a) => a.name)).toEqual(['Kiala', 'Yara']);
  expect(kiala.read.some((w) => /^1\.º 0:0\d\.\d$/.test(w))).toBe(true);
  // They are on the podium, the first in the middle.
  expect(phones.map((p) => p.sees('Kiala').at[1] > p.sees('Yara').at[1] + 0.2)).toEqual([true, true]);
  phones.forEach((p) => p.stop());
  await until('playing');
  expect(phones.map((p) => round(p).number)).toEqual([2, 2]);
  expect([near(yara, 0, 0), near(kiala, 3, 0)]).toEqual([true, true]);
});

test('most: coins count from nothing in each round, are there again, and two with as many share the place', async () => {
  const ends: string[][] = [];
  const { phones: [yara, kiala, zuri], phones, wait, until, round } = await game({ wins: { who: 'most', of: 'moedas' }, round: { lasts: 6, least: 3, rest: 2 }, podium: false }, 3, {
    script: (world) => world.rounds().on('end', (places) => ends.push(places.map((p) => p.name))),
  });
  await until('playing');
  yara.go([0, 7]);
  kiala.go([3, 5]);
  await wait(2.5);
  expect([yara, kiala, zuri].map((p) => p.get('moedas'))).toEqual([2, 1, 0]);
  await until('over');
  expect(ends).toEqual([['Yara', 'Kiala', 'Zuri']]);
  await wait(0.3);
  expect(yara.read).toContain('Ganhaste');
  expect(kiala.read).toContain('Yara ganhou Ficaste em 2.º');
  // What is taken when the round is over is of no round.
  phones.forEach((p) => p.stop());
  await until('playing');
  expect(phones.map((p) => p.get('moedas'))).toEqual([0, 0, 0]);
  expect(yara.world.things.filter((t) => t.piece === 'coin').every((t) => t.there)).toBe(true);
  yara.go([0, 5]);
  kiala.go([3, 5]);
  await until('over');
  await wait(0.3);
  expect(zuri.read.at(-1)).toMatch(/^Empate (Yara e Kiala|Kiala e Yara)$/);
  expect(round(zuri).places.at(-1)!.name).toBe('Zuri');
});

test('last: who falls is out and watches, and the one who is left wins', async () => {
  const { phones: [yara, kiala, zuri], phones, wait, until, falls, states, round } = await game({ wins: { who: 'last' }, round: { least: 3 } }, 3);
  await until('playing');
  await wait(1.2);
  await falls(kiala);
  expect([kiala.me.isOut, yara.sees('Kiala').isOut]).toEqual([true, true]);
  await wait(1);
  expect(states()).toEqual(['playing', 'playing', 'playing']);
  await falls(yara);
  await until('over');
  await wait(0.3);
  // The later somebody went, the better.
  for (const p of phones) expect(round(p).places.map((a) => a.name)).toEqual(['Zuri', 'Yara', 'Kiala']);
  expect(zuri.read).toContain('Ganhaste');
  await until('playing');
  expect(phones.map((p) => p.me.isOut)).toEqual([false, false, false]);
});

test('lives: so many falls, back where they were, and a heart gives one more', async () => {
  const { phones: [yara], wait, until, falls } = await game({ lives: { n: 2 } }, 1);
  await until('playing');
  expect(yara.get('vidas')).toBe(2);
  yara.go([0, 11]);
  await wait(3);
  await falls(yara);
  expect(yara.get('vidas')).toBe(1);
  expect(yara.read).toContain('Última vida');
  // At the checkpoint, and not at the start.
  expect(yara.at[2]).toBeGreaterThan(8);
  yara.go([6, 5]);
  await wait(3);
  expect(yara.get('vidas')).toBe(2);
  await falls(yara);
  await falls(yara);
  expect(yara.me.isOut).toBe(true);
  // Nobody is left: it is over, and another one begins, from the start.
  await until('over');
  await until('playing');
  expect([yara.me.isOut, yara.get('vidas')]).toEqual([false, 2]);
  expect(yara.at[2]).toBeLessThan(1);
});

test('back: always from where they began, whatever they reached', async () => {
  const { phones: [yara], wait, until, falls } = await game({ wins: { who: 'first' }, back: { to: 'start' } }, 1);
  await until('playing');
  yara.go([0, 11]);
  await wait(3);
  yara.stop();
  await falls(yara);
  expect(near(yara, 0, 0)).toBe(true);
});

test('longest: whoever goes longest without falling, also when they fell in the end', async () => {
  const { phones: [yara, kiala], phones, wait, until, falls, round } = await game({ wins: { who: 'longest' }, round: { lasts: 9, least: 2 } }, 2);
  await until('playing');
  await wait(3);
  await falls(kiala);
  await wait(3.4);
  await falls(yara);
  await until('over');
  await wait(0.3);
  for (const p of phones) expect(round(p).places.map((a) => a.name)).toEqual(['Yara', 'Kiala']);
  expect(yara.read).toContain('Ganha quem ficar mais tempo sem cair');
});

test('teams: even, in their colours on every phone, and what each one has counts together', async () => {
  const { phones: all, wait, until, round, joins } = await game({ wins: { who: 'most', of: 'moedas' }, round: { lasts: 7, least: 4 }, teams: { colors: ['coral', 'sea'] } }, 4);
  const phones = [...all];
  await until('playing');
  const teams = phones.map((p) => p.me.team);
  expect([...teams].sort()).toEqual([0, 0, 1, 1]);
  for (const p of phones) expect(NAMES.map((name) => p.sees(name).team)).toEqual(teams);
  const wears = (p: Phone, name: string) => (p.sees(name) as unknown as { dressed: { main: string } }).dressed.main;
  expect(wears(phones[0], 'Kiala')).toBe(wears(phones[3], 'Kiala'));
  expect(new Set(NAMES.map((name) => wears(phones[0], name))).size).toBe(2);
  // Who comes later goes to one of them, and nobody changes sides.
  const late = await joins('Weza');
  await wait(0.5);
  expect(late.me.team).not.toBeNull();
  expect(phones.map((p) => p.me.team)).toEqual(teams);
  phones[0].go([0, 7]);
  await until('over');
  await wait(0.4);
  const won = teams[0];
  for (const [i, p] of phones.entries()) expect(p.read.at(-1)).toBe(`${teams[i] === won ? 'A tua equipa ganhou' : `Ganhou a equipa ${won ? 'Mar' : 'Coral'}`} 2 : 0`);
  expect(round(late).places.slice(0, 2).every((p) => p.team === won)).toBe(true);
});

test('who comes in the middle plays at once, but where it would be an advantage', async () => {
  for (const [rules, out] of [[{ wins: { who: 'most', of: 'moedas' } }, false], [{ wins: { who: 'last' } }, true]] as [Rules, boolean][]) {
    const { phones, wait, until, joins, round, close } = await game({ ...rules, round: { least: 2, lasts: 8, rest: 2 } }, 2);
    await until('playing');
    await wait(1);
    const zuri = await joins('Zuri');
    await wait(1);
    expect([round(zuri).state, zuri.me.isOut]).toEqual(['playing', out]);
    if (out) expect(zuri.read).toContain('Entras na próxima ronda');
    await until('over');
    await until('playing');
    expect(zuri.me.isOut).toBe(false);
    close();
  }
});

test('the phone that decides leaves in the middle, and another one goes on with the same round', async () => {
  const { phones: [yara, kiala, zuri], wait, until, round } = await game({ wins: { who: 'most', of: 'moedas' }, round: { lasts: 8, least: 2 } }, 3);
  await until('playing');
  kiala.go([3, 5]);
  await wait(2);
  yara.leaves();
  await wait(1);
  expect([round(kiala).state, round(kiala).number]).toEqual(['playing', 1]);
  await wait(6.5);
  expect(round(zuri).places.map((p) => p.name)).toEqual(['Kiala', 'Zuri']);
});

test('in code it is the same thing: the round of the file, or the same words in a script', async () => {
  const heard: string[] = [];
  const { phones: [yara], until } = await play(async ({ open }) => {
    const world = await open(worldOf(undefined), { together: true });
    const round = world.rounds({ wins: { who: 'first' }, round: { count: 1 } });
    expect(world.rounds()).toBe(round);
    round.on('start', () => heard.push('start'));
    round.on('end', (places) => heard.push(places.map((p) => p.name).join()));
  }, ['Yara']).then((t) => ({ ...t, until: (s: string, n = 15) => t.until(() => t.phones[0].world.rounds().state === s, n, s) }));
  await until('playing');
  yara.go([0, 18]);
  await until('over');
  expect(heard).toEqual(['start', 'Yara']);
  expect(yara.read.at(-1)).toMatch(/^Conseguiste 0:0\d\.\d$/);
});

test('rules that a script gets wrong are said, and the world goes on', async () => {
  const said: string[] = [];
  const { warn } = console;
  console.warn = (...all: unknown[]) => void said.push(all.join(' '));
  try {
    const { phones: [yara], wait } = await play(async ({ open }) => {
      const world = await open(worldOf(undefined));
      world.rounds({ wins: { who: 'fastest' } } as never);
      world.rounds({ wins: { who: 'most', of: 'moeda' }, round: { lasts: 5 } });
      world.rounds({ least: 3 });
    }, ['Yara']);
    await wait(4);
    expect(yara.world.rounds().state).toBe('playing');
  } finally {
    console.warn = warn;
  }
  expect(said.join('\n')).toMatch(/fastest[\s\S]*Querias dizer "moedas"[\s\S]*Este mundo já tem regras/);
});

test('nobody wins, and a world with no rules has none', async () => {
  const { phones: [yara], wait, until } = await game({ wins: { who: 'nobody' }, round: { lasts: 3, rest: 1 } }, 1);
  await until('playing');
  await until('over');
  expect(yara.read.filter((w) => /ganh|vence/i.test(w))).toEqual([]);
  await until('playing');
  const free = await play(async ({ open }) => void (await open(worldOf(undefined))), ['Yara']);
  await free.wait(5);
  expect(free.phones[0].read).toEqual([]);
  await wait(0);
});

test('a race with cars: through the checkpoint and the finish at the wheel, and after a fall they go on with the car', async () => {
  const things = [
    { id: 'a1', piece: 'car.buggy', at: [0, 0, 3] },
    { id: 'a2', piece: 'car.buggy', at: [6, 0, 3] },
    { id: 'm1', piece: 'coin', at: [0, 0.4, 12], does: { take: { gives: { moedas: 1 } } } },
    { id: 'c', piece: 'gate.check', at: [0, 0, 22], size: [2, 1.4, 1] },
    { id: 'f', piece: 'gate.finish', at: [0, 0, 34], size: [2, 1.4, 1] },
  ];
  const t = await play(async ({ open }) => void (await open({ ...worldOf({ wins: { who: 'first' }, round: { least: 2, count: 4, rest: 3 }, lives: { n: 3 } }, things), starts: [{ at: [-2, 0, 3] }, { at: [8, 0, 3] }] }, { together: true })), ['Yara', 'Kiala'], { network: { delay: 50 } });
  const { phones: [yara, kiala], wait, until } = t;
  const car = (p: Phone) => p.world.find('a1')!;
  // They get in while it counts, and nobody goes before the end of it.
  await until(() => yara.world.rounds().state === 'counting', 5, 'the count');
  await wait(0.4);
  expect(yara.offers).toBe('Entrar');
  yara.press();
  yara.push(0);
  await wait(1.5);
  expect([yara.state, Math.round(car(yara).at[2])]).toEqual(['ride', 3]);
  await until(() => yara.at[2] > 24, 12, 'the checkpoint');
  expect(yara.get('moedas')).toBe(1);
  // Off the world with it: a life less, and there they are again, at the wheel.
  yara.stop();
  (yara.me as unknown as { game: { riding: { place: (i: unknown, at: object, turn: number) => void } } }).game.riding.place(car(yara), { x: 60, y: -40, z: 60 }, 0);
  await wait(1.2);
  expect([yara.state, yara.get('vidas')]).toEqual(['ride', 2]);
  expect(Math.hypot(yara.at[0], yara.at[2] - 22)).toBeLessThan(3);
  expect(Math.hypot(car(kiala).at[0], car(kiala).at[2] - 22)).toBeLessThan(3);
  yara.push(0);
  kiala.go([0, 38]);
  await until(() => yara.world.rounds().state === 'over', 20, 'the end');
  expect(kiala.world.rounds().places.map((p) => p.name)).toEqual(['Yara', 'Kiala']);
  yara.stop();
  // For the next one they are on foot, and the cars where they were.
  await until(() => yara.world.rounds().number === 2 && yara.world.rounds().state === 'playing', 15, 'the next round');
  await wait(0.5);
  for (const p of t.phones) expect(Math.hypot(car(p).at[0], car(p).at[2] - 3), p.name).toBeLessThan(0.3);
  expect(yara.state).toBe('stand');
});

test('whoever goes along takes, reaches and arrives too', async () => {
  const things = [{ id: 'a', piece: 'car.candongueiro', at: [0, 0, 3] }, { id: 'f', piece: 'gate.finish', at: [0, 0, 26], size: [2, 1.4, 1] }];
  const heard: string[] = [];
  const { phones: [yara, kiala], wait } = await play(async ({ open }) => {
    const world = await open({ ...worldOf(undefined, things), starts: [{ at: [-2, 0, 3] }, { at: [2, 0, 3] }] }, { together: true });
    world.on('finish', (who) => heard.push(who.name));
  }, ['Yara', 'Kiala']);
  await wait(0.5);
  yara.press();
  await wait(0.4);
  kiala.press();
  await wait(0.4);
  expect([yara.state, kiala.state]).toEqual(['ride', 'sit']);
  yara.push(0);
  await wait(4);
  expect(heard.sort()).toEqual(['Kiala', 'Yara']);
});

test('water: the last one who did not get wet wins, and without the rule they swim', async () => {
  for (const [water, out] of [[{ is: 'fall' }, true], [undefined, false]] as const) {
    const pads = [0, 6].map((x) => ({ piece: 'pad.square', at: [x, 1, 0], size: [2, 1, 2] }));
    const t = await play(async ({ open }) => {
      await open({ format: 'zwo.world', version: 1, land: { side: 80, cells: 16, water: 3, beyond: 'sea', heights: btoa(String.fromCharCode(...new Uint8Array(17 * 17 * 2))) }, starts: [0, 6].map((x) => ({ at: [x, 3.6, 0], turn: 0 })), things: pads.map((p) => ({ ...p, at: [p.at[0], 3.1, p.at[2]] })), rules: { wins: { who: 'last' }, round: { least: 2, count: 1 }, ...(water ? { water } : {}) } }, { together: true });
    }, ['Yara', 'Kiala']);
    const [yara, kiala] = t.phones;
    await t.until(() => yara.world.rounds().state === 'playing', 5, 'the round');
    await t.wait(1.2);
    yara.go([0, 12]);
    await t.wait(2);
    expect([yara.state, yara.me.isOut]).toEqual(out ? ['out', true] : ['swim', false]);
    await t.wait(1);
    expect(kiala.world.rounds().state).toBe(out ? 'over' : 'playing');
    if (out) expect(kiala.read).toContain('Ganhaste');
    t.close();
  }
});
