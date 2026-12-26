import { describe, expect, test } from 'bun:test';

import { progress, readKept, type Held, type Server, type Values } from '../data/web-games/progress';

/** A server that keeps the later one, as ours does. */
function there() {
  const it = {
    kept: null as { data: Values; turn: number } | null,
    up: true,
    puts: 0,
    get server(): Server {
      return {
        get: async () => {
          if (!it.up) throw new Error('offline');
          return JSON.parse(JSON.stringify(it.kept ?? { data: null, turn: 0 }));
        },
        put: async (next) => {
          if (!it.up) throw new Error('offline');
          it.puts++;
          if (it.kept && it.kept.turn >= next.turn) return { older: JSON.parse(JSON.stringify(it.kept)) };
          it.kept = JSON.parse(JSON.stringify(next));
          return 'kept';
        },
      };
    },
  };
  return it;
}

function phone(server?: Server) {
  const disk: Held = { data: {}, turn: 0, mine: [] };
  const timers: (() => void)[] = [];
  const open = () => {
    // The one that was open told what it had as it closed.
    timers.length = 0;
    const p = progress({
      read: () => ({ ...disk }),
      write: (k) => void Object.assign(disk, { emptied: false }, JSON.parse(JSON.stringify(k))),
      server,
      later: (f) => timers.push(f) as never,
      never: () => {},
    });
    return { ...p, set: (key: string, value: unknown) => { p.put(key, (all) => ({ ...all, [key]: value })); p.save(); } };
  };
  const wait = async () => {
    for (const f of timers.splice(0)) f();
    for (let i = 0; i < 30; i++) await Promise.resolve();
  };
  return { disk, open, wait };
}

describe('what a game keeps', () => {
  test('many changes go in one call, and another phone goes on from there', async () => {
    const s = there();
    const [a, b] = [phone(s.server), phone(s.server)];
    const game = a.open();
    for (let i = 1; i <= 40; i++) game.set('best', i);
    await a.wait();
    expect([s.puts, s.kept]).toEqual([1, { data: { best: 40 }, turn: 1 }]);
    const other = b.open();
    await other.pull();
    expect(other.all()).toEqual({ best: 40 });
    // It has nothing to tell.
    await b.wait();
    expect(s.puts).toBe(1);
  });

  test('with no network it stays here, and goes the next time', async () => {
    const s = there();
    const a = phone(s.server);
    s.up = false;
    a.open().set('best', 7);
    await a.wait();
    expect(a.disk).toMatchObject({ data: { best: 7 }, turn: 0, mine: ['best'] });
    s.up = true;
    const again = a.open();
    await again.pull();
    expect([again.all(), s.kept?.data, a.disk.turn, a.disk.mine]).toEqual([{ best: 7 }, { best: 7 }, 1, []]);
  });

  test('two phones at once: what each one did last is there on both', async () => {
    const s = there();
    const [a, b] = [phone(s.server), phone(s.server)];
    const [x, y] = [a.open(), b.open()];
    await Promise.all([x.pull(), y.pull()]);
    x.set('skin', 'blue');
    y.set('best', 12);
    await a.wait();
    await b.wait();
    expect(s.kept?.data).toEqual({ skin: 'blue', best: 12 });
    // The one that wrote first finds it as soon as it writes again, or the next time.
    x.set('level', 3);
    await a.wait();
    expect(s.kept?.data).toEqual({ skin: 'blue', best: 12, level: 3 });
    expect(x.all()).toEqual({ skin: 'blue', best: 12, level: 3 });
    await y.pull();
    expect(y.all()).toEqual({ skin: 'blue', best: 12, level: 3 });
  });

  test('an old phone that comes back does not undo the newer one', async () => {
    const s = there();
    const [a, b] = [phone(s.server), phone(s.server)];
    a.open().set('best', 5);
    await a.wait();
    const y = b.open();
    await y.pull();
    for (let i = 6; i <= 20; i++) y.set('best', i);
    await b.wait();
    const again = a.open();
    await again.pull();
    expect([again.all(), s.kept?.data]).toEqual([{ best: 20 }, { best: 20 }]);
  });

  test('the server answers late: what was done meanwhile stands, over what was there', async () => {
    const s = there();
    s.kept = { data: { best: 20, skin: 'red' }, turn: 15 };
    const a = phone(s.server);
    const x = a.open();
    const pulling = x.pull();
    x.set('best', 21);
    await pulling;
    await a.wait();
    expect([x.all(), s.kept.data]).toEqual([{ best: 21, skin: 'red' }, { best: 21, skin: 'red' }]);
  });

  test('emptied, it is empty everywhere', async () => {
    const s = there();
    s.kept = { data: { best: 20 }, turn: 15 };
    const a = phone(s.server);
    await a.open().empty();
    const b = phone(s.server).open();
    await b.pull();
    expect([s.kept.data, b.all()]).toEqual([{}, {}]);
  });

  test('taken off one phone, it goes on in the account and on the others', async () => {
    const s = there();
    const a = phone(s.server);
    const x = a.open();
    x.set('level', 40);
    await x.drop();
    expect(a.disk).toMatchObject({ data: {}, turn: 0 });
    const b = phone(s.server).open();
    await b.pull();
    expect(b.all()).toEqual({ level: 40 });
    // The page that was open is closing, and writes nothing over what is gone.
    x.set('level', 41);
    await a.wait();
    expect([a.disk.data, s.kept!.data]).toEqual([{}, { level: 40 }]);
    // And back on this phone, it goes on from there.
    const again = a.open();
    await again.pull();
    expect(again.all()).toEqual({ level: 40 });
  });

  test('taken off with no network, what nobody else has yet stays until it was told', async () => {
    const s = there();
    s.up = false;
    const a = phone(s.server);
    a.open().set('level', 3);
    await a.open().drop();
    expect(a.disk.data).toEqual({ level: 3 });
    s.up = true;
    await a.open().pull();
    expect(s.kept?.data).toEqual({ level: 3 });
  });

  test('what was only ever on this phone goes with it', async () => {
    const a = phone();
    a.open().set('level', 3);
    await a.open().drop();
    expect(a.disk.data).toEqual({});
  });

  test('what stays on the phone is told to nobody, and nonsense from the server is nothing', async () => {
    const a = phone();
    const x = a.open();
    x.set('best', 1);
    await x.pull();
    expect(a.disk.data).toEqual({ best: 1 });
    for (const bad of [null, {}, { data: null, turn: 0 }, { data: [], turn: 2 }, { data: {}, turn: 1.5 }, 'x']) expect(readKept(bad)).toBeNull();
  });

  test('a phone that was without network does not undo what another one did meanwhile, however much it wrote', async () => {
    const s = there();
    const [a, b] = [phone(s.server), phone(s.server)];
    a.open().set('level', 1);
    await a.open().push();
    let y = b.open();
    await y.pull();
    // One plays with no network, and changes one thing many times.
    s.up = false;
    const x = a.open();
    await x.pull();
    for (const volume of [0.2, 0.4, 0.6, 0.8]) x.set('volume', volume);
    await a.wait();
    s.up = true;
    // The other one goes on, and the account has it.
    y.set('level', 7);
    y.set('coins', 900);
    await b.wait();
    // The first opens the game again.
    const again = a.open();
    await again.pull();
    const all = { level: 7, coins: 900, volume: 0.8 };
    expect([again.all(), s.kept?.data]).toEqual([all, all]);
    y = b.open();
    await y.pull();
    expect(y.all()).toEqual(all);
    expect([a.disk.mine, b.disk.mine]).toEqual([[], []]);
  });

  test('told, and the answer was lost: it is not told again', async () => {
    const s = there();
    const a = phone({ get: s.server.get, put: async (k) => (await s.server.put(k), Promise.reject(new Error('gone'))) });
    a.open().set('best', 7);
    await a.wait();
    expect([s.kept, a.disk.mine]).toEqual([{ data: { best: 7 }, turn: 1 }, ['best']]);
    await a.open().pull();
    expect([a.disk.turn, a.disk.mine, s.puts]).toEqual([1, [], 1]);
  });

  test('emptied with no network, it is emptied when there is one, whatever another phone wrote', async () => {
    const s = there();
    const [a, b] = [phone(s.server), phone(s.server)];
    a.open().set('level', 3);
    await a.wait();
    const y = b.open();
    await y.pull();
    s.up = false;
    await a.open().empty();
    s.up = true;
    y.set('level', 4);
    await b.wait();
    const x = a.open();
    x.set('volume', 1);
    await x.pull();
    expect([x.all(), s.kept?.data, a.disk.emptied]).toEqual([{ volume: 1 }, { volume: 1 }, false]);
    await y.pull();
    expect(y.all()).toEqual({ volume: 1 });
  });

  test('phones that go on and off line, each with names of its own, and none loses any', async () => {
    let n = 7;
    const luck = (below: number) => (n = (n * 48271) % 2147483647) % below;
    for (let story = 0; story < 200; story++) {
      const s = there();
      const phones = [0, 1, 2].map(() => ({ ...phone(s.server) }));
      const last: Record<string, number> = {};
      for (let i = 0; i < 40; i++) {
        const who = luck(3);
        const p = phones[who];
        s.up = luck(3) > 0;
        const game = p.open();
        await game.pull();
        for (let j = luck(4); j > 0; j--) {
          const key = `${who} ${luck(3)}`;
          game.set(key, (last[key] = story * 1000 + i * 10 + j));
        }
        if (luck(2)) await p.wait();
      }
      s.up = true;
      for (const p of [...phones, ...phones]) await p.open().pull();
      for (const p of phones) expect(p.open().all(), `story ${story}`).toEqual(last);
      expect(s.kept?.data ?? {}).toEqual(last);
    }
  });
});
