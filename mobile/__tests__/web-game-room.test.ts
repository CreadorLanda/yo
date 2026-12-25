import { describe, expect, test } from 'bun:test';

import { luck, World, type Phone } from './support/room-net';
import { tell, wrongIn, type Story } from './support/room-story';

/** Phones on a good network, already playing together. */
function table(names: string[], { watchers = 0, ...net }: { watchers?: number; delay?: number; jitter?: number; loss?: number } = {}) {
  const world = new World(luck(7));
  Object.assign(world.net, { delay: 40, jitter: 10, loss: 0 }, net);
  const phones = names.map((name, i) => world.phone(name, i < names.length - watchers ? i : null));
  for (const p of phones) {
    world.connect(p);
    world.run(300);
  }
  world.run(2000);
  return { world, phones };
}
const events = (p: Phone, kind: string) => p.game.all.filter((e) => e[0] === kind);
const said = (p: Phone) => p.game.heard.map((m) => m.data);

describe('a room', () => {
  test('one alone is in at once, and is the host', () => {
    const { phones: [a] } = table(['Nzinga']);
    expect(a.game.all[0]).toMatchObject(['here', { me: 'id-Nzinga', seat: 0, host: 'id-Nzinga', state: {}, mine: {} }]);
    expect(a.game.people.size).toBe(1);
  });

  test('two hear each other, in the order things were said', () => {
    const { world, phones: [a, b] } = table(['Nzinga', 'Beto'], { jitter: 80, loss: 0.1 });
    for (let i = 0; i < 40; i++) {
      a.did(['msg', { a: i }]);
      b.did(['msg', { b: i }]);
      world.run(70);
    }
    world.run(3000);
    expect(said(b)).toEqual(Array.from({ length: 40 }, (_, i) => ({ a: i })));
    expect(said(a)).toEqual(Array.from({ length: 40 }, (_, i) => ({ b: i })));
  });

  test('of two who write under the same name at once, the same one wins on every phone', () => {
    const { world, phones } = table(['Nzinga', 'Beto', 'Yara', 'Kiala'], { watchers: 1 });
    for (let i = 0; i < 30; i++) {
      phones.slice(0, 3).forEach((p) => p.did(['set', 'turn', `${p.person.name} ${i}`]));
      world.run(400);
      const [first, ...rest] = phones.map((p) => p.game.state.turn);
      expect(rest).toEqual([first, first, first]);
      expect(String(first)).toEndWith(` ${i}`);
    }
  });

  test('what is one player\'s own is written by that player alone, and seen by all', () => {
    const { world, phones: [a, b, w] } = table(['Nzinga', 'Beto', 'Tina'], { watchers: 1 });
    a.did(['mine', 'x', 12]);
    b.did(['mine', 'x', 7]);
    world.run(500);
    for (const p of [a, b, w]) expect(p.game.mine).toEqual({ 'id-Nzinga': { x: 12 }, 'id-Beto': { x: 7 } });
    a.did(['mine', 'x']);
    world.run(1000);
    for (const p of [a, b, w]) expect(p.game.mine).toEqual({ 'id-Nzinga': {}, 'id-Beto': { x: 7 } });
  });

  test('whoever comes late finds it all as it is: the state, the clock, and the same luck', () => {
    const { world, phones: [a, b] } = table(['Nzinga', 'Beto']);
    a.did(['set', 'round', 3], ['mine', 'points', 40], ['msg', 'before']);
    world.run(20_000);
    const c = world.phone('Yara', 2);
    world.connect(c);
    world.run(1500);
    expect(c.game.state).toEqual({ round: 3 });
    expect(c.game.mine).toEqual({ 'id-Nzinga': { points: 40 } });
    expect(said(c)).toEqual([]);
    expect([b.game.seed, c.game.seed]).toEqual([a.game.seed, a.game.seed]);
    expect(Math.abs(c.game.time() - a.game.time())).toBeLessThan(40);
    expect(a.game.people.has('id-Yara')).toBe(true);
  });

  test('when the host leaves, the next seat goes on from where it was', () => {
    const { world, phones: [a, b, c] } = table(['Nzinga', 'Beto', 'Yara']);
    a.did(['set', 'round', 5]);
    world.run(500);
    world.leave(a);
    world.run(1000);
    expect([b.game.host, c.game.host]).toEqual(['id-Beto', 'id-Beto']);
    expect(events(c, 'out')).toEqual([['out', 'id-Nzinga']]);
    b.did(['set', 'round', 6]);
    world.run(500);
    expect(c.game.state).toEqual({ round: 6 });
  });

  test('whoever falls for ten seconds hears all of it when they are back, and says what they had to say', () => {
    const { world, phones: [a, b, c] } = table(['Nzinga', 'Beto', 'Yara']);
    world.fall(b, 10_000);
    for (let i = 0; i < 20; i++) {
      a.did(['msg', i], ['set', 'ball', i]);
      if (i < 5) b.did(['msg', `b${i}`]);
      world.run(500);
    }
    // The others were told, and nothing was told to the one who fell.
    expect(events(c, 'out')).toEqual([['out', 'id-Beto']]);
    expect(events(b, 'out')).toEqual([]);
    world.run(2000);
    expect(said(b)).toEqual(Array.from({ length: 20 }, (_, i) => i));
    expect(b.game.backs).toEqual([false]);
    expect(said(a)).toEqual(['b0', 'b1', 'b2', 'b3', 'b4']);
    expect(events(c, 'in').at(-1)).toMatchObject(['in', { id: 'id-Beto' }]);
    expect(b.game.state).toEqual({ ball: 19 });
  });

  test('whoever lost too much is told so, and has the state all the same', () => {
    const { world, phones: [a, b] } = table(['Nzinga', 'Beto']);
    world.fall(b, 40_000);
    for (let i = 0; i < 400; i++) {
      a.did(['msg', i], ['set', 'ball', i]);
      world.run(100);
    }
    world.run(5000);
    expect(b.game.backs).toEqual([true]);
    expect(b.game.state).toEqual({ ball: 399 });
    expect(said(b).at(-1)).toBe(399);
    expect(said(b).length).toBeLessThan(300);
  });

  test('whoever watches hears everything, also after falling, and changes nothing', () => {
    const { world, phones: [a, w] } = table(['Nzinga', 'Tina'], { watchers: 1 });
    w.did(['set', 'round', 99], ['msg', 'boo']);
    a.did(['set', 'round', 1], ['msg', 'one']);
    world.run(500);
    expect(a.game.state).toEqual({ round: 1 });
    expect(said(a)).toEqual([]);
    expect(w.game.state).toEqual({ round: 1 });
    world.fall(w, 8000);
    world.run(4000);
    a.did(['msg', 'two'], ['set', 'round', 2]);
    world.run(6000);
    expect(said(w)).toEqual(['one', 'two']);
    expect(w.game.state).toEqual({ round: 2 });
    expect(w.game.backs).toEqual([false]);
    expect(w.sent.packets).toBe(0);
  });

  test('a seat that is freed goes to somebody else, who can then play', () => {
    const { world, phones: [a, b, w] } = table(['Nzinga', 'Beto', 'Tina'], { watchers: 1 });
    world.seat(b, null);
    world.seat(w, 1);
    world.run(1000);
    expect(w.game.seat).toBe(1);
    w.did(['msg', 'olá']);
    world.run(500);
    expect(said(a)).toEqual(['olá']);
    expect(a.game.people.get('id-Beto')!.seat).toBeNull();
  });

  test('what is for one alone goes to that one alone', () => {
    const { world, phones: [a, b, c] } = table(['Nzinga', 'Beto', 'Yara']);
    const seen: string[] = [];
    world.onPacket = (_, data, how) => {
      if (data.includes('king of hearts')) seen.push(...(how.to ?? ['everybody']));
    };
    a.did(['msg', 'king of hearts', { to: ['id-Beto'] }], ['msg', 'your turn']);
    world.run(4000);
    expect(said(b)).toEqual(['king of hearts', 'your turn']);
    expect(said(c)).toEqual(['your turn']);
    expect(new Set(seen)).toEqual(new Set(['user-Beto']));
  });
});

// Every phone has to end in the same room, whatever happened. The same seed tells
// the same story: `ROOM_STORIES=20000 bun test` tells many more.
const MORE = Number(process.env.ROOM_STORIES) || 0;
const stories: [name: string, story: Story, times: number][] = [
  ['two who only play', { players: 2 }, 100],
  ['eight at once', { players: 8, lasts: 10_000 }, 30],
  ['people who come late', { players: 4, watchers: 2, late: true }, 150],
  ['phones that fall', { players: 3, watchers: 1, falls: true, lasts: 40_000 }, 150],
  ['people who leave, the host too', { players: 4, watchers: 1, leaves: true, lasts: 30_000 }, 150],
  ['pairs that do not hear each other, and two hosts', { players: 3, cuts: true, lasts: 30_000 }, 150],
  ['seats that change hands', { players: 2, watchers: 2, swaps: true, lasts: 30_000 }, 150],
  ['games that are opened anew', { players: 3, watchers: 1, restarts: true, lasts: 30_000 }, 150],
  ['all of it together', { players: 4, watchers: 2, falls: true, leaves: true, cuts: true, swaps: true, restarts: true, late: true, lasts: 40_000 }, 200],
];
describe('in the end every phone is in the same room', () => {
  test.each(stories)('%s', (_, story, times) => {
    for (let seed = 1; seed <= (MORE || times); seed++) expect(wrongIn(tell(seed, story)), `story ${seed}`).toEqual([]);
  }, 3_600_000);
});
