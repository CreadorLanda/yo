/** Phones at one table, with everything but LiveKit and the server: the key, the seals, who is there, and the room. */
import { describe, expect, test } from 'bun:test';
import nacl from 'tweetnacl';

import type { PlayPerson, WebTable } from '@/data/api/play';
import { personIn } from '@/data/mods/ids';
import type { Line, LineEars, Topic } from '@/data/web-games/line';
import type { RoomEvent } from '@/data/web-games/room';
import { tableSession, type Session } from '@/data/web-games/session';
import type { Card } from '@/data/web-games/who';

import { Game, luck } from './support/room-net';

type Phone = { who: string; session: Session; game: Game; ears: LineEars; up: boolean; online: boolean; shown: Card; changes: number };

function world(seed: number, { game = 'trumuno', origin = 'table', seats = 2 }: { game?: string; origin?: WebTable['origin']; seats?: number } = {}) {
  const dice = luck(seed);
  let t = 1_700_000_000_000;
  let n = 0;
  const jobs: { at: number; n: number; run: () => void }[] = [];
  const after = (ms: number, run: () => void) => void jobs.push({ at: t + ms, n: n++, run });
  const phones: Phone[] = [];
  /** Every byte that the server passed on. */
  const passed: { from: string; topic: Topic; bytes: Uint8Array; to?: readonly string[] }[] = [];
  const net = { delay: 60, jitter: 20, /** What is lost on the way. */ loses: (_: { from: string; topic: Topic; to?: readonly string[] }) => false };
  const person = (who: string, seat: number, watching = false): PlayPerson =>
    ({ user_id: who, name: `${who[0].toUpperCase()}${who.slice(1)} Silva`, username: who, avatar: who === 'beto' ? 'https://x/beto.jpg' : '', seat, wins: 0, media_ok: true, ready: false, friend: true, watching });
  let table = {
    id: 'table-1', host_id: 'nzinga', game: `web:${game}`, web: { id: game, build: 'b', name: 'Trumuno', seats }, access: 'friends', origin, status: 'lobby', from_chat: true,
    version: 1, people: [], requests: [], can_run: false, media_open: true, min_players: 1, max_players: seats, now: '',
  } as unknown as WebTable;
  /** The server says who sits where, and everybody at the table hears of it. */
  const sit = (people: [who: string, seat: number][]) => {
    table = { ...table, version: table.version + 1, people: people.map(([who, seat]) => person(who, seat)).sort((a, b) => a.seat - b.seat) };
    const next = table;
    for (const p of phones) after(dice.between(5, 150), () => p.session.update(next));
  };
  const alive = (p: Phone) => p.up && p.online;
  const carry = (from: Phone, topic: Topic, bytes: Uint8Array, how: { to?: readonly string[]; fast?: boolean } = {}) => {
    if (!alive(from)) return;
    if (net.loses({ from: from.who, topic, to: how.to })) return;
    passed.push({ from: from.who, topic, bytes, to: how.to });
    for (const to of phones) if (to !== from && to.up && (!how.to || how.to.includes(to.who))) after(net.delay + (how.fast ? dice.between(0, net.jitter) : 0), () => alive(to) && to.ears.heard(from.who, topic, bytes));
  };
  const connect = (p: Phone) => {
    p.up = true;
    for (const other of phones) if (other !== p && other.up) {
      p.ears.came(other.who);
      after(dice.between(5, 80), () => other.up && p.up && other.ears.came(p.who));
    }
    p.ears.open();
  };
  const cut = (p: Phone, notices: number) => {
    p.up = false;
    after(notices, () => !p.up && p.ears.fell());
    for (const other of phones) if (other !== p) after(notices + 300, () => !p.up && other.ears.went(p.who));
  };
  const add = (who: string, { opened = false, shown = { name: who, picture: true }, everybody = false, slow = 0 }: { opened?: boolean; shown?: Card; everybody?: boolean; /** How long its line takes to open, in ms. */ slow?: number } = {}) => {
    const phone = { who, up: false, online: true, shown, changes: 0, game: new Game(() => t) } as Phone;
    phones.push(phone);
    phone.session = tableSession({
      table, me: who, opened, everybody,
      line: (ears): Line => {
        phone.ears = ears;
        after(slow + dice.between(100, 400), () => connect(phone));
        return {
          send: (topic, bytes, how) => carry(phone, topic, bytes, how),
          again: () => {
            cut(phone, 0);
            after(300, () => connect(phone));
          },
          close: () => cut(phone, 0),
        };
      },
      // The sessions of messages, as far as this goes: only the one it is for can open it, and knows who it is from.
      sealTo: async (to, text) => Buffer.from(JSON.stringify([who, to, Buffer.from(text).toString('base64')])).toString('base64'),
      openFrom: async (from, box) => {
        const [by, to, text] = JSON.parse(Buffer.from(box, 'base64').toString()) as string[];
        if (to !== who || by !== from) throw new Error('not for me');
        return Buffer.from(text, 'base64').toString();
      },
      card: () => phone.shown,
      picture: async (url) => `data:image/jpeg;base64,${Buffer.from(url).toString('base64')}`,
      tell: (events: readonly RoomEvent[]) => phone.game.hear(events),
      changed: () => phone.changes++,
      reachable: async () => phone.online,
      now: () => t,
      random: dice.next,
    });
    return phone;
  };
  const run = async (ms: number) => {
    const end = t + ms;
    while (t < end) {
      t += 50;
      for (const job of jobs.filter((j) => j.at <= t).sort((a, b) => a.at - b.at || a.n - b.n)) {
        jobs.splice(jobs.indexOf(job), 1);
        job.run();
      }
      for (const p of phones) p.session.tick();
      for (let i = 0; i < 6; i++) await Promise.resolve();
    }
  };
  const did = (p: Phone, ...ops: unknown[][]) => {
    for (const op of ops) p.game.did(op);
    p.session.do(ops);
  };
  return { add, sit, run, did, net, phones, passed, connect, cut, dice, after, table: () => table };
}
const said = (p: Phone) => p.game.heard.map((m) => m.data);

describe('a table on a few phones', () => {
  test('two play and a third watches, and the server saw nothing of it', async () => {
    const w = world(1);
    w.sit([['nzinga', 0]]);
    const a = w.add('nzinga', { opened: true });
    a.session.join();
    await w.run(1500);
    w.sit([['nzinga', 0], ['beto', 1]]);
    const b = w.add('beto');
    b.session.join();
    await w.run(1500);
    w.sit([['nzinga', 0], ['beto', 1], ['tina', 2]]);
    const c = w.add('tina');
    c.session.join();
    w.did(a, ['set', 'round', 1], ['msg', 'the king of hearts']);
    w.did(b, ['mine', 'points', 12345]);
    await w.run(3000);
    for (const p of [a, b, c]) {
      expect(p.session.look()).toEqual({ stage: 'in', here: new Set(['nzinga', 'beto', 'tina']) });
      expect(p.game.state).toEqual({ round: 1 });
      expect(p.game.mine[personIn('trumuno', 'beto')]).toEqual({ points: 12345 });
      expect(p.game.host).toBe(personIn('trumuno', 'nzinga'));
    }
    expect(c.game.seat).toBeNull();
    expect(said(b)).toEqual(['the king of hearts']);
    // Names and pictures got there, and no id that leads to anybody.
    const beto = a.game.people.get(personIn('trumuno', 'beto'))!;
    expect(beto).toEqual({ id: personIn('trumuno', 'beto'), name: 'beto', avatar: expect.stringMatching(/^data:image\/jpeg;base64,/), seat: 1 });
    expect(JSON.stringify(a.game.all)).not.toContain('"beto.jpg');
    // The server passed on bytes: nothing of the game can be read in them, nor of the key.
    const all = Buffer.concat(w.passed.filter((x) => x.topic === 'zwo.game').map((x) => Buffer.from(x.bytes))).toString('latin1');
    for (const word of ['round', 'king', 'points', '12345', 'beto', 'life', 'beat']) expect(all.includes(word), word).toBe(false);
    expect(w.passed.filter((x) => x.topic === 'zwo.key').every((x) => !Buffer.from(x.bytes).toString().includes('table-key'))).toBe(true);
    // Whoever only watches said nothing.
    expect(w.passed.some((x) => x.from === 'tina')).toBe(false);
  });

  test('whoever loses the network for ten seconds knows that it is them, and goes on from where it was', async () => {
    const w = world(2);
    w.sit([['nzinga', 0], ['beto', 1]]);
    const a = w.add('nzinga', { opened: true });
    const b = w.add('beto');
    for (const p of [a, b]) p.session.join();
    await w.run(3000);
    // The line notices nothing yet: whoever finds out is this phone, by asking.
    b.online = false;
    for (let i = 0; i < 10; i++) {
      w.did(a, ['msg', i], ['set', 'ball', i]);
      await w.run(500);
    }
    expect(b.session.look().stage).toBe('fallen');
    expect(a.session.look()).toEqual({ stage: 'in', here: new Set(['nzinga']) });
    // Beto's game is not told that Nzinga fell, nor that it is the host now.
    expect(b.game.all.filter((e) => e[0] === 'out' || e[0] === 'host')).toEqual([]);
    for (let i = 10; i < 20; i++) {
      w.did(a, ['msg', i], ['set', 'ball', i]);
      await w.run(500);
    }
    b.online = true;
    await w.run(4000);
    expect(b.session.look().stage).toBe('in');
    expect(said(b)).toEqual(Array.from({ length: 20 }, (_, i) => i));
    expect(b.game.state).toEqual({ ball: 19 });
    expect(b.game.backs).toEqual([false]);
    expect(a.game.away.size).toBe(0);
  });

  test('the host leaves, the next one goes on, and whoever comes after is given the key by them', async () => {
    const w = world(3, { seats: 3 });
    w.sit([['nzinga', 0], ['beto', 1]]);
    const a = w.add('nzinga', { opened: true });
    const b = w.add('beto');
    for (const p of [a, b]) p.session.join();
    await w.run(2500);
    w.did(a, ['set', 'round', 4]);
    await w.run(300);
    a.session.end('left');
    w.sit([['beto', 1]]);
    await w.run(1000);
    expect(b.game.host).toBe(personIn('trumuno', 'beto'));
    expect(b.game.people.size).toBe(1);
    w.sit([['yara', 0], ['beto', 1]]);
    const c = w.add('yara');
    c.session.join();
    await w.run(3000);
    expect(c.game.state).toEqual({ round: 4 });
    // The lowest seat, so it is the host from here on.
    expect([b.game.host, c.game.host]).toEqual([personIn('trumuno', 'yara'), personIn('trumuno', 'yara')]);
  });

  test('whoever only watches and never got the key comes in again for it', async () => {
    const w = world(11);
    w.sit([['nzinga', 0], ['beto', 1], ['tina', 2]]);
    const [a, b, c] = [w.add('nzinga', { opened: true }), w.add('beto'), w.add('tina')];
    let lost = 0;
    w.net.loses = ({ topic, to }) => topic === 'zwo.key' && !!to?.includes('tina') && lost++ < 1;
    for (const p of [a, b, c]) p.session.join();
    await w.run(6000);
    expect([lost, c.game.joined]).toEqual([1, 0]);
    await w.run(9000);
    w.did(a, ['set', 'round', 3]);
    await w.run(500);
    expect(c.game.state).toEqual({ round: 3 });
  });

  test('a seat that is freed goes to whoever watched, who can then play', async () => {
    const w = world(4);
    w.sit([['nzinga', 0], ['beto', 1], ['tina', 2]]);
    const [a, b, c] = [w.add('nzinga', { opened: true }), w.add('beto'), w.add('tina')];
    for (const p of [a, b, c]) p.session.join();
    await w.run(3500);
    w.sit([['nzinga', 0], ['tina', 1], ['beto', 3]]);
    await w.run(1500);
    w.did(c, ['msg', 'my turn']);
    w.did(b, ['msg', 'not mine']);
    await w.run(500);
    expect(said(a)).toEqual(['my turn']);
    expect([c.game.seat, b.game.seat]).toEqual([1, null]);
  });

  test('two who opened at the same moment end up in one room, with one key', async () => {
    for (let seed = 1; seed <= 20; seed++) {
      const w = world(seed);
      w.sit([['nzinga', 0], ['beto', 1]]);
      const [a, b] = [w.add('nzinga', { opened: true }), w.add('beto', { opened: true })];
      for (const p of [a, b]) p.session.join();
      await w.run(9000);
      w.did(a, ['set', 'round', seed]);
      w.did(b, ['msg', 'hi']);
      await w.run(1000);
      expect([b.game.state, said(a), a.game.seed], `seed ${seed}`).toEqual([{ round: seed }, ['hi'], b.game.seed]);
    }
  });

  test('to a creator\'s game each one is who they said, and nobody at all until they say', async () => {
    const game = 'ao.zeca.corrida';
    const w = world(5, { game });
    w.sit([['nzinga', 0], ['beto', 1], ['tina', 2]]);
    const a = w.add('nzinga', { opened: true, shown: { name: 'Rainha', picture: true } });
    const b = w.add('beto', { shown: { name: 'B', picture: false } });
    const c = w.add('tina');
    for (const p of [a, b, c]) p.session.join();
    await w.run(3500);
    const [beto, tina, nzinga] = ['beto', 'tina', 'nzinga'].map((who) => personIn(game, who));
    expect(a.game.people.get(beto)).toEqual({ id: beto, name: 'B', seat: 1 });
    expect(b.game.people.get(nzinga)).toMatchObject({ name: 'Rainha' });
    // Whoever watches cannot say it, and is not named.
    expect(a.game.people.get(tina)).toEqual({ id: tina, name: 'Player', seat: null });
    b.shown = { name: 'Beto', picture: true };
    b.session.shown();
    await w.run(500);
    expect(a.game.people.get(beto)).toMatchObject({ name: 'Beto', avatar: expect.any(String) });
    // Another character, and nothing else: it is told again, and stays when the name changes.
    const look = '1.s2h7k1f3t8b0o4w5n10.D9553F.F1E7D2';
    b.shown = { ...b.shown, look };
    b.session.shown();
    await w.run(500);
    expect(a.game.people.get(beto)).toMatchObject({ name: 'Beto', look });
    expect(b.game.people.get(beto)).toMatchObject({ look });
  });

  test('the names are there also when each phone began with a key of its own, or was slow to connect', async () => {
    const game = 'ao.zeca.corrida';
    for (let seed = 1; seed <= 20; seed++) {
      const w = world(seed, { game });
      w.sit([['nzinga', 0], ['beto', 1]]);
      const a = w.add('nzinga', { opened: true });
      const b = w.add('beto', seed % 2 ? { opened: true } : { slow: 9000 });
      for (const p of [a, b]) p.session.join();
      await w.run(16_000);
      const names = (p: Phone) => ['nzinga', 'beto'].map((who) => p.game.people.get(personIn(game, who))?.name);
      expect([names(a), names(b)], `seed ${seed}`).toEqual([['nzinga', 'beto'], ['nzinga', 'beto']]);
      // Nobody who was only slow makes a key.
      if (seed % 2 === 0) expect(w.passed.some((x) => x.from === 'beto' && x.topic === 'zwo.key')).toBe(false);
    }
  });

  test('in a call, people who are not at the table see the game too', async () => {
    const w = world(6, { origin: 'call' });
    w.sit([['nzinga', 0], ['beto', 1]]);
    const [a, b, v] = [w.add('nzinga', { opened: true }), w.add('beto'), w.add('viva')];
    for (const p of [a, b, v]) p.session.join();
    await w.run(3000);
    w.did(a, ['set', 'round', 2], ['msg', 'go']);
    await w.run(500);
    expect([v.game.state, said(v), v.game.seat]).toEqual([{ round: 2 }, ['go'], null]);
    expect(a.game.people.size).toBe(2);
    expect(w.passed.some((x) => x.from === 'viva')).toBe(false);
  });

  test('in a live anybody who watches has the key, and nobody is asked for it', async () => {
    const w = world(7, { origin: 'live' });
    w.sit([['nzinga', 0]]);
    const a = w.add('nzinga', { opened: true, everybody: true });
    const crowd = Array.from({ length: 12 }, (_, i) => w.add(`viewer${i}`, { everybody: true }));
    for (const p of [a, ...crowd]) p.session.join();
    w.did(a, ['set', 'round', 9]);
    await w.run(4000);
    w.did(a, ['set', 'round', 10]);
    await w.run(500);
    for (const v of crowd) expect(v.game.state).toEqual({ round: 10 });
    expect(w.passed.some((x) => x.topic === 'zwo.key')).toBe(false);
  });

  test('somebody on the wire who is not at the table is not given the key, and is not heard', async () => {
    const w = world(8);
    w.sit([['nzinga', 0], ['beto', 1]]);
    const [a, b] = [w.add('nzinga', { opened: true }), w.add('beto')];
    for (const p of [a, b]) p.session.join();
    await w.run(2500);
    const x = w.add('intruso');
    x.session.join();
    await w.run(6000);
    expect(x.game.joined).toBe(0);
    expect(w.passed.some((p) => p.to?.includes('intruso'))).toBe(false);
    // Shouting bytes at them does nothing either.
    for (let i = 0; i < 3000; i++) {
      a.ears.heard('intruso', 'zwo.game', nacl.randomBytes(600));
      a.ears.heard('beto', 'zwo.key', nacl.randomBytes(100));
    }
    w.did(b, ['msg', 'still here']);
    await w.run(15_000);
    w.did(b, ['msg', 'and here']);
    await w.run(500);
    expect(said(a).at(-1)).toBe('and here');
  });

  test('a game that asks late is told all of it, and one that left hears nothing more', async () => {
    const w = world(9);
    w.sit([['nzinga', 0], ['beto', 1]]);
    const [a, b] = [w.add('nzinga', { opened: true }), w.add('beto')];
    a.session.join();
    await w.run(2500);
    w.did(a, ['set', 'round', 7]);
    await w.run(3000);
    expect(b.game.all).toEqual([]);
    b.session.join();
    expect(b.game.state).toEqual({ round: 7 });
    b.session.part();
    const before = b.game.all.length;
    w.did(a, ['set', 'round', 8]);
    await w.run(500);
    expect(b.game.all.length).toBe(before);
    b.session.join();
    expect(b.game.state).toEqual({ round: 8 });
  });

  test('taken out of the table, it is over, once', async () => {
    const w = world(10);
    w.sit([['nzinga', 0], ['beto', 1]]);
    const [a, b] = [w.add('nzinga', { opened: true }), w.add('beto')];
    for (const p of [a, b]) p.session.join();
    await w.run(2500);
    b.ears.lost('removed');
    b.session.end('left');
    expect(b.session.look()).toMatchObject({ stage: 'over', why: 'removed' });
    expect(b.game.end).toBe('removed');
    w.sit([['nzinga', 0]]);
    await w.run(500);
    expect(a.game.people.size).toBe(1);
  });
});
