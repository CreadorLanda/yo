/**
 * What a game may do is limited, and what another phone may do is limited too:
 * its program may be anybody's.
 */
import { describe, expect, test } from 'bun:test';

import { events, luck, said, table, World, type Phone } from './support/room-net';
import { stranger } from './support/room-stranger';
import { tell, wrongIn, type Story } from './support/room-story';

describe('limits', () => {
  test('a game says sixty things a second in at most twenty packets, and is told once that the rest was dropped', () => {
    const { world, phones: [a, b] } = table(['Nzinga', 'Beto']);
    const before = a.sent.packets;
    let n = 0;
    for (let i = 0; i < 200; i++) {
      for (let j = 0; j < 10; j++) a.did(['msg', n++]);
      world.run(50);
    }
    // Ten seconds, with what may be said at once.
    expect(said(b).length).toBeGreaterThan(590);
    expect(said(b).length).toBeLessThan(740);
    expect(said(b)).toEqual([...(said(b) as number[])].sort((x, y) => x - y));
    expect((a.sent.packets - before) / 10).toBeLessThanOrEqual(21);
    expect(a.game.slow).toBe(1);
  });

  test('something that moves in every frame is seen to move, in few packets, and ends where it ended', () => {
    const { world, phones: [a, b] } = table(['Nzinga', 'Beto'], { loss: 0.1, jitter: 30 });
    const before = { ...a.sent };
    for (let i = 0; i < 600; i++) {
      a.did(['mine', 'x', i]);
      world.run(16);
    }
    const xs = events(b, 'mine').map((e) => e[3] as number);
    expect(xs.length).toBeGreaterThan(140);
    expect(xs).toEqual([...xs].sort((x, y) => x - y));
    // Never still for long, whatever was lost on the way.
    expect(Math.max(...xs.slice(1).map((x, i) => x - xs[i]))).toBeLessThan(25);
    expect((a.sent.packets - before.packets) / 9.6).toBeLessThanOrEqual(21);
    world.run(1000);
    expect(b.game.mine['id-Nzinga']).toEqual({ x: 599 });
  });

  test('a thousand names that change in every frame still go in packets that others take', () => {
    const { world, phones: [a, b] } = table(['Nzinga', 'Beto']);
    let largest = 0;
    let asked = 0;
    world.onPacket = (_, data) => {
      largest = Math.max(largest, data.length);
      if (data.includes('"ask"')) asked++;
    };
    for (let i = 0; i < 200; i++) {
      a.did(...Array.from({ length: 1000 }, (_, k) => ['set', `cell ${k}`, i + k]));
      world.run(16);
    }
    world.run(12_000);
    expect(largest).toBeLessThan(24 * 1024);
    // Nothing was missing, and nobody was too loud.
    expect([asked, events(b, 'out').length]).toEqual([0, 0]);
    expect(b.game.state).toEqual(a.game.state);
    expect(Object.keys(b.game.state).length).toBe(1000);
    expect(b.game.state['cell 999']).toBe(199 + 999);
  });

  test('what was written before a message is there when the message arrives', () => {
    const { world, phones: [a, b] } = table(['Nzinga', 'Beto'], { loss: 0.3, jitter: 120 });
    for (let i = 0; i < 60; i++) {
      a.did(['set', 'score', i], ['msg', i]);
      world.run(90);
    }
    world.run(4000);
    let score = -1;
    let heard = 0;
    for (const e of b.game.all) {
      if (e[0] === 'set') score = e[2] as number;
      if (e[0] !== 'msg') continue;
      heard++;
      expect(score).toBeGreaterThanOrEqual(e[2] as number);
    }
    expect(heard).toBe(60);
  });

  test('what is fast never comes late: only what is newer than the last is heard', () => {
    const { world, phones: [a, b] } = table(['Nzinga', 'Beto'], { loss: 0.2, jitter: 300 });
    for (let i = 0; i < 200; i++) {
      a.did(['msg', i, { fast: true }]);
      world.run(50);
    }
    world.run(1000);
    const heard = said(b) as number[];
    expect(heard.length).toBeGreaterThan(20);
    expect(heard).toEqual([...heard].sort((x, y) => x - y));
  });

  test('what is too large goes nowhere, and the game hears what is there', () => {
    const { world, phones: [a, b] } = table(['Nzinga', 'Beto']);
    const big = 'x'.repeat(16 * 1024 + 1);
    a.did(['set', 'map', 'small']);
    a.core.do([['msg', big], ['set', 'map', big], ['mine', 'x', big]]);
    expect(events(a, 'set').at(-1)).toEqual(['set', 'map', 'small', 'id-Nzinga']);
    expect(a.game.slow).toBe(1);
    // Four of these are all that fits in what is shared, and one in what is one's own.
    const part = 'y'.repeat(15 * 1024);
    for (let i = 0; i < 6; i++) a.core.do([['set', `part${i}`, part]]);
    for (let i = 0; i < 3; i++) a.core.do([['mine', `part${i}`, part.slice(0, 5000)]]);
    world.run(5000);
    expect(Object.keys(b.game.state).sort()).toEqual(['map', 'part0', 'part1', 'part2', 'part3']);
    expect(Object.keys(b.game.mine['id-Nzinga'])).toEqual(['part0']);
  });

  test('nonsense from the game changes nothing', () => {
    const { world, phones: [a, b] } = table(['Nzinga', 'Beto']);
    let deep: unknown = 1;
    for (let i = 0; i < 5000; i++) deep = [deep];
    const loop: Record<string, unknown> = {};
    loop.me = loop;
    const nonsense = [
      null, 7, 'x', {}, [null], [[]], [['set']], [['set', '__proto__', { x: 1 }]], [['set', 7, 1]], [['set', 'a\nb', 1]], [['set', 'k'.repeat(65), 1]],
      [['msg', deep]], [['set', 'd', deep]], [['msg', loop]], [['set', 'l', loop]], [['msg', 1n]], [['mine', '', 1]], [['msg', 'hi', { to: ['nobody'] }]], [['msg', () => 1, { to: 4 }]],
    ];
    const none = said(b).length;
    for (const ops of nonsense.slice(0, -1)) expect(() => a.core.do(ops)).not.toThrow();
    world.run(1000);
    expect(b.game.state).toEqual({});
    expect(said(b).length).toBe(none);
    expect(({} as { x?: number }).x).toBeUndefined();
  });

  test('the clock never goes back, and gets to where the host\'s is', () => {
    const world = new World(luck(3));
    Object.assign(world.net, { delay: 120, jitter: 200, loss: 0.1 });
    const phones = ['Nzinga', 'Beto', 'Tina'].map((name, i) => world.phone(name, i < 2 ? i : null, [0, 40_000, -7000][i]));
    phones.forEach((p) => world.connect(p));
    world.run(4000);
    const was = phones.map((p) => p.core.look().time);
    for (let i = 0; i < 3000; i++) {
      world.run(20);
      if (i === 1000) world.leave(phones[0]);
      phones.forEach((p, k) => {
        if (p.off) return;
        const { time } = p.core.look();
        expect(time).toBeGreaterThan(was[k]);
        // Nor does it run away.
        expect(time - was[k]).toBeLessThan(31);
        was[k] = time;
      });
    }
    // Whoever watches cannot measure how long it took to get to them.
    expect(Math.abs(was[1] - was[2])).toBeLessThan(200);
  });
});

describe('a phone that means harm', () => {
  const packetOf = (world: World, from: Phone, what: string): Record<string, never> => {
    let found = '{}';
    world.onPacket = (p, data) => {
      if (p === from && data.includes(`"${what}"`)) found = data;
    };
    world.run(2000);
    world.onPacket = () => {};
    return JSON.parse(found);
  };
  const lifeOf = (p: Phone) => Math.floor(1_000_000 + p.skew);
  /** Two who play and a third whose program was changed. */
  const both = () => {
    const at = table(['Nzinga', 'Beto', 'Yara']);
    const [a, b, c] = at.phones;
    a.did(['set', 'round', 1], ['mine', 'points', 10]);
    b.did(['mine', 'points', 20]);
    at.world.run(1000);
    const { room } = packetOf(at.world, b, 'beat').beat as { room: [number, number] };
    return { ...at, a, b, c, room, bad: stranger(at.world, c) };
  };
  /** They go on as if nothing had happened. */
  const goesOn = ({ world, a, b }: { world: World; a: Phone; b: Phone }) => {
    world.run(12_000);
    a.did(['set', 'round', 2], ['msg', 'still here']);
    b.did(['mine', 'points', 21]);
    world.run(1500);
    for (const p of [a, b]) {
      expect(p.game.state).toEqual({ round: 2 });
      expect(p.game.mine['id-Nzinga']).toEqual({ points: 10 });
      expect(p.game.mine['id-Beto']).toEqual({ points: 21 });
      expect(p.game.host).toBe('id-Nzinga');
      expect(p.core.look().stage).toBe('in');
    }
    expect(said(b).at(-1)).toBe('still here');
  };

  test('says things that are no packet, of any shape and size', () => {
    const at = both();
    const nest = (n: number) => '['.repeat(n) + ']'.repeat(n);
    const nonsense = [
      '', 'x', '{', '[]', 'null', '0', '"hi"', '{}', '{"life":-1}', '{"life":1e99}', '{"life":1,"line":{}}', '{"life":1,"line":[0,["m",1]]}', '{"life":1,"line":[1,["m"]]}',
      '{"life":1,"line":[1,["x","k",1]]}', '{"life":1,"line":[1,["s","__proto__",1,{"a":1}]]}', '{"life":1,"line":[1,["s","k","1",1]]}', '{"life":1,"beat":{}}', '{"life":1,"ask":[]}',
      '{"life":1,"give":{"room":[1,2],"has":[]}}', '{"life":1,"give":{"room":[1,2],"has":{"x":[1]}}}', nest(20_000), `{"life":1,"line":[1,["m",${nest(5000)}]]}`, `{"life":1,"line":[1,["m","${'z'.repeat(40_000)}"]]}`,
    ];
    for (const n of nonsense) at.bad.says(n);
    goesOn(at);
    expect(({} as { a?: number }).a).toBeUndefined();
  });

  test('says that its line is where counting ends', () => {
    const at = both();
    const { bad } = at;
    for (const first of [2 ** 53 - 2, 1e12 - 1, 1e12 - 3]) bad.says({ line: [first, ['m', 1], ['m', 2], ['m', 3], ['m', 4]] });
    at.world.run(20_000);
    bad.says({ line: [1e12 - 3, ['m', 1], ['m', 2]] });
    bad.says({ line: [1e12 - 1, ['m', 3], ['m', 4]] });
    goesOn(at);
  });

  test('writes what is somebody else\'s, in a line, in a run and in a room of its own making', () => {
    const at = both();
    const { bad, a, b, room } = at;
    const has = { 'user-Beto': [lifeOf(b), 400], 'user-Nzinga': [lifeOf(a), 400] };
    const forged = { 'user-Beto': [['points', 9e5, 'user-Beto', 0]], 'user-Nzinga': [['points', 9e5, 'user-Nzinga', 0]] };
    bad.says({ line: [1, ['o', 'points', 5000, 999]] });
    for (const born of [room, [0, 1], [room[0], 0]]) {
      bad.says({ give: { room: born, time: 8000, has, shared: [['round', 9e5, 'user-Nzinga', 66]], own: forged } });
      bad.says({ give: { room: born, time: 8000, ping: at.world.t, has, runs: [['user-Beto', lifeOf(b), 2, [['o', 'points', 9000, 0], ['m', 'I give up']]]] } });
      at.world.run(1500);
    }
    goesOn(at);
    // Its own is its own.
    expect(a.game.mine['id-Yara']).toEqual({ points: 999 });
    expect(said(a)).not.toContain('I give up');
  });

  test('is the host, and lies about somebody who is away', () => {
    const { world, phones: [a, b, c] } = table(['Nzinga', 'Beto', 'Yara']);
    b.did(['mine', 'points', 20], ['msg', 'one']);
    world.run(1500);
    const { room } = packetOf(world, b, 'beat').beat as { room: number[] };
    const bad = stranger(world, a);
    world.fall(b, 9000);
    let ping = world.t;
    for (let i = 0; i < 12; i++) {
      const has = { 'user-Beto': [lifeOf(b), 1_000_000_000, 5], 'user-Yara': [9e12, 7] };
      bad.says({ beat: { room, top: 0, own: 0, ping: ping++, time: c.core.look().time, sum: 0, echo: {}, has } }, [c], true);
      world.run(1000);
    }
    world.run(15_000);
    // Beto is back, and is heard: what was said of him was not true.
    b.did(['msg', 'two'], ['mine', 'points', 30]);
    c.did(['msg', 'three']);
    world.run(3000);
    expect(said(c)).toEqual(['one', 'two']);
    expect(c.game.mine['id-Beto']).toEqual({ points: 30 });
    expect(said(b)).toContain('three');
  });

  test('is the host, and says that it is another century: whoever believed it comes in again once it is gone', () => {
    const { world, phones: [a, b, c] } = table(['Nzinga', 'Beto', 'Yara']);
    const { room } = packetOf(world, b, 'beat').beat as { room: number[] };
    const bad = stranger(world, a);
    for (let i = 0; i < 5; i++) {
      bad.says({ beat: { room, top: 0, own: 0, ping: world.t + i, time: 9e12, sum: 0, echo: {}, has: {} } }, [c], true);
      world.run(1000);
    }
    world.leave(a);
    world.run(10_000);
    c.did(['set', 'round', 7], ['mine', 'points', 1]);
    b.did(['mine', 'points', 2]);
    world.run(3000);
    for (const p of [b, c]) {
      expect(p.game.state).toEqual({ round: 7 });
      expect(p.game.mine).toEqual({ 'id-Beto': { points: 2 }, 'id-Yara': { points: 1 } });
    }
    expect(Math.abs(b.core.look().time - c.core.look().time)).toBeLessThan(60);
  });

  test('writes with a time that has not come, so that nobody could write over it', () => {
    const at = both();
    at.bad.says({ line: [1, ['s', 'round', 9e13, 'mine'], ['s', 'round', 4_000_000, 'mine too']] });
    at.world.run(1000);
    expect(at.a.game.state).toEqual({ round: 1 });
    goesOn(at);
  });

  test('shouts, and is not heard: the others go on, and it costs them little', () => {
    const at = both();
    const { world, bad, a, b } = at;
    const names = Array.from({ length: 500 }, (_, i) => ['s', `spam${i}`, 1, i]);
    let turn = 0;
    let heard = 0;
    const { hear } = b.core;
    b.core.hear = (who, data) => {
      const from = performance.now();
      hear(who, data);
      if (who === 'user-Yara') heard += performance.now() - from;
    };
    const letters = b.sent.letters;
    const began = events(b, 'msg').length;
    // Six hundred packets a second, of everything, for twenty seconds.
    for (let i = 0; i < 1000; i++) {
      for (let k = 0; k < 12; k++) {
        const n = ++turn;
        const kind = n % 4;
        if (kind === 0) bad.says({ fast: [n, ['m', n]] }, [a, b], true);
        else if (kind === 1) bad.says({ line: [n * 600, ...names] }, [a, b]);
        else if (kind === 2) bad.says({ ask: { ping: n, want: 'all', you: 1 } }, [a, b]);
        else bad.says('['.repeat(20_000), [a, b]);
      }
      if (i % 10 === 0) a.did(['msg', `a${i}`]);
      world.run(20);
    }
    // Twelve thousand packets, in much less than the time that a frame takes for each hundred.
    expect(heard).toBeLessThan(1500);
    // Nzinga was heard all along, in order.
    const words = said(b).filter((m) => String(m).startsWith('a'));
    expect(words).toEqual(Array.from({ length: 100 }, (_, i) => `a${i * 10}`));
    expect(events(b, 'msg').length - began).toBeLessThan(2000);
    // It got the room a few times, and not three thousand.
    expect(b.sent.letters - letters).toBeLessThan(400_000);
  });

  test('says one thing to one and another to the other: in the end both have the same', () => {
    const at = both();
    const { bad, world, a, b, room } = at;
    bad.says({ line: [1, ['s', 'turn', 5000, 'yours']] }, [a]);
    bad.says({ line: [1, ['s', 'turn', 5000, 'mine']] }, [b]);
    for (let i = 0; i < 20; i++) {
      bad.says({ beat: { room, top: 1, own: 0, ping: world.t + i } }, [a, b], true);
      world.run(1000);
    }
    expect(a.game.state.turn).toBe('yours');
    expect(b.game.state.turn).toBe('yours');
  });

  test('does not make the memory grow, whoever it speaks of', () => {
    const at = both();
    const { bad, world, a, room } = at;
    let ping = 0;
    for (let i = 0; i < 600; i++) {
      const life = i * 10 + 1;
      const ghosts = Array.from({ length: 30 }, (_, k) => `ghost${i}-${k}`);
      bad.says({ life, line: [i + 2, ['s', `k${i}`, 6000 + i, 'x'.repeat(200)], ['o', `k${i}`, 6000 + i, 'x'.repeat(200)]] }, [a]);
      bad.says({ life, give: { room, time: 1, has: Object.fromEntries(ghosts.map((g) => [g, [1, 1]])), shared: [], own: Object.fromEntries(ghosts.map((g) => [g, [['k', 1, g, 'x'.repeat(100)]]])) } }, [a]);
      bad.says({ life, beat: { room, top: i, own: 1, ping: ping++ } }, [a], true);
      world.run(100);
    }
    world.run(5000);
    const { state, mine, people } = a.core.look();
    expect(JSON.stringify(state).length).toBeLessThan(140 * 1024);
    expect(JSON.stringify(mine).length).toBeLessThan(40 * 1024);
    expect(people.length).toBe(2);
    // What it wrote is in the room, as what any player writes. Once it is gone, that is the same room for the others.
    world.leave(at.c);
    a.did(['set', 'round', 2]);
    at.b.did(['mine', 'points', 21]);
    world.run(15_000);
    expect(a.game.state).toMatchObject({ round: 2 });
    expect(at.b.game.state).toEqual(a.game.state);
    expect(a.game.mine['id-Beto']).toEqual({ points: 21 });
  });
});

const MORE = Number(process.env.ROOM_STORIES) || 0;
const stories: [name: string, story: Story, times: number][] = [
  ['one of them changes what it heard, and says it again', { players: 3, watchers: 1, harm: true, lasts: 30_000 }, 150],
  ['and everything else goes wrong too', { players: 4, watchers: 2, harm: true, falls: true, cuts: true, swaps: true, leaves: true, late: true, lasts: 40_000 }, 150],
];
describe('once whoever means harm is gone, every phone is in the same room', () => {
  test.each(stories)('%s', (_, story, times) => {
    for (let seed = 1; seed <= (MORE || times); seed++) expect(wrongIn(tell(seed, story)), `story ${seed}`).toEqual([]);
  }, 3_600_000);
});
