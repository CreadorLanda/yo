import type { Room } from '@zwosocial/games';
import { expect, test } from 'bun:test';
import type { World } from '../src/api';
import { play } from '../src/testing';

/**
 * What another phone says, and what a script gets wrong, is read as a world file is: what cannot be is left out, and the world
 * goes on for everybody. A number that is none, in one body, stops the physics of all of them for good.
 */
const WORLD = {
  format: 'zwo.world',
  version: 1,
  land: { side: 60, cells: 32, water: null, beyond: 'nothing' },
  starts: [{ at: [0, 0, 0] }, { at: [1, 0, 0] }],
  things: [
    { id: 'c1', piece: 'coin', at: [20, 0.5, 0] },
    { id: 'b1', piece: 'ball.foot', name: 'bola', at: [5, 2, 5], still: false },
    { id: 'car', piece: 'car.candongueiro', at: [-12, 0, 0] },
    { id: 'be', piece: 'bench', at: [-4, 0, 4] },
    { id: 'd', piece: 'door.slide', name: 'porta', at: [0, 0, 9] },
    { id: 'pl', piece: 'pad.round', name: 'pad', at: [0, 1, -9], does: { move: { by: [0, 2, 0], in: 3 } } },
    { id: 'st', piece: 'pad.round', name: 'still', at: [5, 0, -9] },
  ],
};
/** Two are there, one of them does that, and the other one runs. Says what broke, and how far they got. */
async function after(does: (room: Room, world: World) => void, seconds = 2.5) {
  let broke = '';
  const { phones, wait, close } = await play(async ({ open }) => {
    const world = await open(WORLD, { together: true });
    world.rounds({ least: 3 });
    world.places('n');
    world.points('n');
    world.bot({ name: 'Rato', at: [8, 0, 8] });
  }, ['Yara', 'Mau']);
  const [yara, mau] = phones;
  await wait(0.5);
  does(mau.world.room!, mau.world);
  yara.go([10, 0]);
  for (let i = 0; i < seconds * 30 && !broke; i++) await wait(1 / 30).catch((e: Error) => (broke = e.message));
  const at = yara.at;
  close();
  return { broke, far: at[0] };
}

const things: [string, (room: Room) => void][] = [
  ['a turn with no time', (r) => r.set('x.pl', { d: { spin: {} } })],
  ['a way with no time', (r) => r.set('x.pl', { d: { move: { by: [0, 2, 0] } } })],
  ['a way that is a word', (r) => r.set('x.pl', { d: { move: { by: 'up', in: 2 } } })],
  ['a door that goes nowhere', (r) => (r.set('x.st', { d: { opens: {} } }), r.set('o.st', [1, 1, 0, 0]))],
  ['a wind out of this world', (r) => r.set('x.pl', { d: { push: { by: [0, 1e30, 0] } } })],
  ['a place that is too far', (r) => r.set('x.b1', { p: [1e8, 0, 0, 0] })],
  ['a road of words', (r) => r.set('x.pl', { g: [['a', 0, 0], [0, 0, 0], 0, 1] })],
  ['a colour that is a list', (r) => r.set('x.pl', { c: [] })],
  ['what was taken by nobody', (r) => (r.set('t.c1', ['x', { toString: 1 }]), r.set('c.pl', { valueOf: 1 }))],
  ['music out of nothing', (r) => r.set('music', ['a.mp3', { toString: 1 }])],
];
const people: [string, (room: Room) => void][] = [
  ['somebody as big as a word', (r) => r.me.set('p', { z: 'big' })],
  ['somebody who sits on a number', (r) => r.me.set('p', { s: 5, i: 7, c: {}, r: 5 })],
  ['somebody who counts in lists', (r) => (r.me.set('p', { v: { n: { toString: 1 } } }), r.set('w.n', { toString: 1 }))],
  ['a bot who sits on a number', (r) => (r.set('b.bot1', { s: 5, z: {} }), r.set('g.bot1', { n: 'a', way: 3 }))],
  ['a bot sent to a word', (r) => (r.set('g.bot1', { n: 7, to: ['a', NaN, {}], near: 'x', face: 4 }), r.set('g.bot1', { n: 8, to: [1e300, 0, 0], w: {} }))],
  ['somebody who goes too far', (r) => (r.me.set('m', [0, 1e300, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), r.me.set('d', ['car', [1e300]]))],
  ['words that are none', (r) => r.send([['q', { toString: 1 }], ['p', 'dust', [0, 0, 0], { much: {} }], ['n', 'coin', { at: 4 }], ['s', {}, {}], ['w', 'title', {}, []]])],
  ['a round that never ends', (r) => r.set('r.0', { s: 'playing', n: 1e300, at: 0, end: 1e300, p: 5 })],
];
for (const [name, does] of [...things, ...people])
  test(`from another phone: ${name}`, async () => {
    const { broke, far } = await after(does);
    expect(broke).toBe('');
    expect(far).toBeGreaterThan(8);
  });

/** One line of a script. Says what broke, what was said of it, and whether whoever plays can still walk. */
async function script(does: (world: World) => void) {
  const said: string[] = [];
  const { warn } = console;
  let broke = '';
  let world!: World;
  const { phones: [yara], wait, close } = await play(async ({ open }) => void (world = await open(WORLD)), ['Yara']);
  await wait(0.3);
  console.warn = (...all: unknown[]) => void said.push(all.join(' '));
  try {
    does(world);
  } finally {
    console.warn = warn;
  }
  yara.go([10, 0]);
  for (let i = 0; i < 70 && !broke; i++) await wait(1 / 30).catch((e: Error) => (broke = e.message));
  const at = yara.at;
  close();
  return { broke, said, far: at[0] };
}
const mistakes: [line: string, says: RegExp, does: (w: World) => void][] = [
  ['door.does({ opens: true })', /by/, (w) => (w.find('still')!.does({ opens: true }), w.find('still')!.open())],
  ['pad.does({ spin: { in: 0 } })', /0\.4|0,4/, (w) => w.find('pad')!.does({ spin: { in: 0 } })],
  ['pad.does({ move: { in: 3 } })', /by/, (w) => w.find('still')!.does({ move: { in: 3 } as never })],
  ['pad.does({ mov: … })', /move/, (w) => w.find('still')!.does({ mov: { in: 3 } } as never)],
  ['pad.put([NaN, 1, 1])', /NaN/, (w) => w.find('pad')!.put([NaN, 1, 1])],
  ['pad.put(at, NaN)', /NaN/, (w) => w.find('pad')!.put([0, 1, 0], NaN)],
  ['pad.go([0, undefined, 0])', /go/, (w) => w.find('pad')!.go([0, undefined as never, 0])],
  ['pad.color("azul")', /azul/, (w) => w.find('pad')!.color('azul')],
  ['ball.push([NaN, 1, 1])', /push/, (w) => w.find('bola')!.push([NaN, 1, 1])],
  ['who.push([NaN, 3, 0])', /push/, (w) => w.me.push([NaN, 3, 0])],
  ['who.put([NaN, 1, 0])', /put/, (w) => w.me.put([NaN, 1, 0])],
  ['who.carry(at, NaN)', /carry/, (w) => w.me.carry([1, 1, 1], NaN)],
  ['who.size = NaN', /size/, (w) => void (w.me.size = NaN)],
  ['who.add("moedas", NaN)', /add/, (w) => w.me.add('moedas', NaN)],
];
for (const [line, says, does] of mistakes)
  test(`in a script: ${line}`, async () => {
    const { broke, said, far } = await script(does);
    expect(broke).toBe('');
    expect(said.join('\n')).toMatch(says);
    expect(far).toBeGreaterThan(8);
  });

test('what a script says well goes over what a thing does already', async () => {
  const { said } = await script((w) => {
    const [pad, still] = [w.find('pad')!, w.find('still')!];
    // Only the time is another one: where it goes is as it was.
    pad.does({ move: { in: 6 } as never });
    still.does({ slip: true, bounce: { high: 4 } });
    still.does({ bounce: false });
    expect((pad as unknown as { what: object }).what).toMatchObject({ move: { by: [0, 2, 0], in: 6 } });
    expect((still as unknown as { what: object }).what).toMatchObject({ slip: { much: 0.8 } });
    expect((still as unknown as { what: object }).what).not.toHaveProperty('bounce');
  });
  expect(said).toEqual([]);
});
