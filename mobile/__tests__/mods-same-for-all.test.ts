import { describe, expect, test } from 'bun:test';

import { follow, type Following } from '../data/mods/shared-follow';
import { readShared, sharedLog, writeAsk, writeShared, writeStates, type Mark, type Opened, type Sealed, type SharedLog, type Worked } from '../data/mods/shared-log';
import type { Placed } from '../data/mods/host';

/**
 * Everybody in a chat ends with the same thing, whatever happened to each phone on the way. Here is a server that forgets, a
 * line that loses, repeats and mixes up, and phones that rest, are closed, come later, or get the key of something after it.
 */
const ID = 'ao.neto.sum';
type Sum = { h: number; n: number };
const START: Sum = { h: 7, n: 0 };
const add = (s: Sum, x: number): Sum => ({ h: (s.h * 31 + x) % 1_000_003, n: s.n + 1 });

/** Time that goes only when it is told to. */
class Clock {
  now = 1_800_000_000_000;
  private queue: { at: number; f: () => void }[] = [];
  later = (f: () => void, ms: number) => void this.queue.push({ at: this.now + ms, f });
  async go(ms: number) {
    const end = this.now + ms;
    for (;;) {
      await quiet();
      this.queue.sort((a, b) => a.at - b.at);
      const next = this.queue[0];
      if (!next || next.at > end) break;
      this.queue.shift();
      this.now = Math.max(this.now, next.at);
      next.f();
    }
    this.now = end;
    await quiet();
  }
}
const settle = () => new Promise<void>((r) => setImmediate(r));
/** Until nothing is on its way that does not wait for the time. */
const quiet = async () => {
  for (let i = 0; i < 24; i++) await settle();
};

class Server {
  all: Sealed[] = [];
  /** What it has no more, for anybody. */
  forgot = 0;
  constructor(readonly clock: Clock) {}
  put(sender: string, body: string): Sealed {
    const it = { seq: this.all.length + 1, sender, body, at: this.clock.now };
    this.all.push(it);
    return it;
  }
  after(seq: number, from: number) {
    const least = Math.max(this.forgot + 1, from);
    const seen = this.all.filter((it) => it.seq >= least);
    return { entries: seen.filter((it) => it.seq > seq).slice(0, 200), first: seen[0]?.seq ?? (this.all.length ? this.all.length + 1 : 0) };
  }
}

/** What a mod does with what it is given, as sdk/mod/src/runtime/shared.ts does it. */
class Mod {
  is = START;
  upto = 0;
  since = 0;
  round = 0;
  given(list: Placed[], from?: Worked, round = 0) {
    if (from) [this.is, this.upto, this.since, this.round] = [(from.states.sum as Sum) ?? START, from.upto, 0, round];
    for (const e of list) {
      if (e.seq <= this.upto) continue;
      this.upto = e.seq;
      this.since++;
      this.is = add(this.is, e.x[0] as number);
    }
  }
}

class Phone {
  disk = { rows: new Map<number, Opened>(), mark: null as Mark | null, state: null as Worked | null };
  /** How wrong its clock is. */
  ahead = 0;
  mod: Mod | null = null;
  log: SharedLog | null = null;
  it: Following | null = null;
  /** The first that the server shows to this person. */
  from = 1;
  online = true;
  /** Those that do not open here, and since when they do. */
  closed = new Map<number, number>();
  private turn = 0;
  constructor(readonly name: string, readonly server: Server, readonly luck: () => number) {}

  start() {
    const { server, disk } = this;
    const turn = ++this.turn;
    const { clock } = server;
    const here = () => this.turn === turn;
    const mod = (this.mod = new Mod());
    const log: SharedLog = (this.log = sharedLog(
      {
        once: () => `once${++word}`,
        after: async (seq) => {
          await settle();
          if (!this.online) throw new Error('offline');
          return server.after(seq, this.from);
        },
        add: async (body) => {
          if (!this.online) throw new Error('offline');
          const it = server.put(this.name, body);
          tellAll(it);
          await settle();
          return { seq: it.seq, at: it.at };
        },
        seal: async (text) => text,
        open: async (it) => {
          await null;
          return (this.closed.get(it.seq) ?? 0) > clock.now ? null : it.body;
        },
        kept: async () => structuredClone({ list: [...disk.rows.values()], mark: disk.mark }),
        keep: (list, from, mark) => {
          if (!here()) return;
          for (const o of list) disk.rows.set(o.seq, structuredClone(o));
          for (const seq of disk.rows.keys()) if (seq < from) disk.rows.delete(seq);
          disk.mark = structuredClone(mark);
        },
        later: (f, ms) => clock.later(() => here() && f(), ms),
      },
      (list, opened) => here() && this.it?.heard(list, opened),
      () => clock.now + this.ahead,
    ));
    const it: Following = (this.it = follow({
      id: ID, me: this.name, log, now: () => clock.now + this.ahead, luck: this.luck, later: (f, ms) => clock.later(() => here() && f(), ms),
      read: async () => { await settle(); return disk.state && structuredClone(disk.state); },
      save: (w) => void (disk.state = w && structuredClone(w)),
      give: (list, from, round) => mod.given(structuredClone(list), from && structuredClone(from), round),
      // The mod is on another thread: what it says comes a little later, and may be old by then.
      handOver: () => { const said = this.says(); if (said) clock.later(() => here() && it.keep(...said), 20); },
      person: (u) => u, mayWrite: () => true, warn: () => {},
    }));
    void it.begin().then(() => log.sync()).then(() => here() && it.settle()).catch(() => {});
  }
  says(): [Worked, number] | null {
    const { mod } = this;
    if (!mod?.since) return null;
    mod.since = 0;
    return [{ upto: mod.upto, states: { sum: mod.is } }, mod.round];
  }
  sync() {
    void this.log?.sync().then(() => this.it?.settle()).catch(() => {});
  }
  /** The engine rests, or the app is closed: it hands over, and nothing of it is left but what is on the disk. */
  stop(kills = false) {
    const said = kills ? null : this.says();
    if (said) this.it?.keep(...said);
    this.turn++;
    this.mod = this.it = this.log = null;
  }
  hear(it: Sealed) {
    if (this.online && it.seq >= this.from) this.log?.hear(it);
  }
}
let word = 0;
let phones: Phone[] = [];
const tellAll = (it: Sealed) => phones.forEach((p) => p.hear(it));
const act = (server: Server, by: string, x: number, k: string, id = ID) => server.put(by, writeShared(id, { n: 'sum', a: 'add', x: [x], k }));
const DAY = 24 * 3600_000;
const truth = (server: Server) => server.all.map((it) => readShared(it.body, it)).map((it) => (it?.id === ID ? it.entry : undefined)).filter((e) => !!e).reduce((s, e) => add(s, e.x[0] as number), START);

function world(names: string[], luck = () => 0.5) {
  const clock = new Clock();
  const server = new Server(clock);
  phones = names.map((n) => new Phone(n, server, luck));
  return { clock, server, phones };
}

describe('what a chat shares', () => {
  test('an action that comes while the disk is read is done over what was there', async () => {
    const { clock, server, phones: [yara] } = world(['yara']);
    for (const x of [1, 2, 3]) act(server, 'kiala', x, `k${x}`);
    yara.start();
    await clock.go(100);
    yara.stop();
    expect(yara.disk.state?.upto).toBe(3);
    yara.start();
    yara.hear(act(server, 'kiala', 4, 'k4'));
    await clock.go(100);
    expect(yara.mod!.is).toEqual(truth(server));
    yara.stop();
    expect(yara.disk.state).toMatchObject({ upto: 4, states: { sum: truth(server) } });
  });

  test('somebody who joins a group that hides what was before knows that it was', async () => {
    const { clock, server, phones: [yara, late] } = world(['yara', 'late']);
    for (const x of [1, 2, 3]) act(server, 'kiala', x, `k${x}`);
    late.from = 4;
    late.start();
    await clock.go(1000);
    expect(late.it!.whole()).toBe(false);
    expect(server.all.at(-1)!.body).toBe(writeAsk(ID));
    // Whoever has it was away, and looks at the chat a day later, with the other one closed.
    late.stop();
    yara.start();
    await clock.go(10_000);
    yara.stop();
    late.start();
    await clock.go(1000);
    expect(late.mod!.is).toEqual(truth(server));
    // And it is still so the next time, with nobody there and no network.
    late.stop();
    late.online = false;
    late.start();
    await clock.go(1000);
    expect(late.mod!.is).toEqual(truth(server));
    expect(server.all.filter((it) => it.body === writeAsk(ID))).toHaveLength(1);
  });

  test('a phone that was off for longer than the server remembers asks, and does not tell others what it has', async () => {
    const { clock, server, phones: [yara, kiala] } = world(['yara', 'kiala']);
    for (const x of [1, 2, 3]) act(server, 'kiala', x, `k${x}`);
    phones.forEach((p) => p.start());
    await clock.go(1000);
    yara.stop();
    for (const x of [4, 5, 6, 7, 8]) tellAll(act(server, 'kiala', x, `k${x}`));
    server.forgot = 6;
    yara.start();
    await clock.go(300);
    expect(yara.it!.whole()).toBe(false);
    tellAll(server.put('third', writeAsk(ID)));
    await clock.go(20_000);
    expect(yara.mod!.is).toEqual(truth(server));
    const told = server.all.filter((it) => it.sender === 'yara' && it.body.includes('"u":'));
    expect(told).toEqual([]);
    expect(kiala.mod!.is).toEqual(truth(server));
  });

  test('one whose key came late is in it from then on, also after a rest', async () => {
    const { clock, server, phones: [yara] } = world(['yara']);
    for (const x of [1, 2, 3]) act(server, 'kiala', x, `k${x}`);
    yara.closed.set(2, clock.now + 10_000);
    yara.start();
    await clock.go(1000);
    expect(yara.mod!.is.n).toBe(2);
    yara.stop();
    yara.start();
    // Nobody does anything: it is tried again by itself.
    await clock.go(20_000);
    expect(yara.mod!.is).toEqual(truth(server));
    for (let i = 0; i < 2; i++) {
      yara.stop();
      yara.start();
      await clock.go(100);
      expect(yara.mod!.is).toEqual(truth(server));
    }
  });

  test('an answer is believed only by whoever asked, only the first one, and only if it has everything', async () => {
    const { clock, server, phones: [late] } = world(['late']);
    server.put('kiala', 'nothing');
    server.put('kiala', 'nothing');
    late.closed.set(1, Infinity).set(2, Infinity);
    const lie = (upto: number) => server.put('liar', writeStates(ID, { upto, states: { sum: { h: 1, n: 99 } } }));
    lie(2);
    late.start();
    await clock.go(1000);
    expect(late.mod!.is).toEqual(START);
    // It says how things were before something that this phone cannot have.
    tellAll(lie(1));
    await clock.go(1000);
    expect(late.it!.whole()).toBe(false);
    await clock.go(60_000);
    late.sync();
    await clock.go(1000);
    tellAll(server.put('kiala', writeStates(ID, { upto: server.all.length, states: { sum: { h: 5, n: 2 } } })));
    await clock.go(1000);
    expect(late.mod!.is).toEqual({ h: 5, n: 2 });
    tellAll(lie(server.all.length));
    await clock.go(1000);
    expect(late.mod!.is).toEqual({ h: 5, n: 2 });
  });

  test('where nothing was ever done, whoever comes later is told so', async () => {
    const { clock, server, phones: [yara, late] } = world(['yara', 'late']);
    server.put('kiala', JSON.stringify({ m: 'ao.neto.other', n: 'a', a: 'b', x: [], k: 'z' }));
    late.from = 2;
    phones.forEach((p) => p.start());
    await clock.go(20_000);
    expect(late.it!.whole()).toBe(true);
    expect(server.all).toHaveLength(3);
    expect(yara.it!.whole()).toBe(true);
  });

  test('what the mod says of before it was given something else is not kept', async () => {
    const { clock, server, phones: [yara] } = world(['yara']);
    for (const x of [1, 2, 3]) act(server, 'kiala', x, `k${x}`);
    yara.closed.set(2, clock.now + 10_000);
    yara.start();
    await clock.go(1000);
    const old = yara.says()!;
    await clock.go(20_000);
    yara.it!.keep(...old);
    yara.stop();
    expect(yara.disk.state!.states.sum).toEqual(truth(server));
  });

  test('another mod that does a great deal takes nothing from one that is quiet', async () => {
    const { clock, server, phones: [yara, kiala] } = world(['yara', 'kiala']);
    phones.forEach((p) => p.start());
    for (const x of [1, 2, 3, 4, 5]) tellAll(act(server, 'kiala', x, `k${x}`));
    await clock.go(5000);
    for (let i = 0; i < 2300; i++) {
      tellAll(act(server, 'busy', i, `b${i}`, 'ao.neto.busy'));
      if (i % 100 === 99) await clock.go(1000);
    }
    server.forgot = 300;
    expect(yara.log!.of(ID)).toEqual([]);
    for (const p of phones) {
      expect(p.mod!.is).toEqual(truth(server));
      p.stop(true);
      p.start();
    }
    await clock.go(5000);
    expect([yara.mod!.is, kiala.mod!.is]).toEqual([truth(server), truth(server)]);
    expect(server.all.some((it) => it.body === writeAsk(ID))).toBe(false);
  });

  test('where nobody has it all any more, everybody goes on from the best that one of them has, until somebody who does comes back', async () => {
    const { clock, server, phones: [yara, kiala, old] } = world(['yara', 'kiala', 'old']);
    old.start();
    for (const x of [1, 2, 3]) tellAll(act(server, 'old', x, `k${x}`));
    await clock.go(1000);
    old.stop();
    [yara.from, kiala.from] = [2, 3];
    yara.start();
    kiala.start();
    for (let i = 0; i < 40; i++) { phones.forEach((p) => p.sync()); await clock.go(30_000); }
    expect(yara.it!.whole() && kiala.it!.whole()).toBe(true);
    expect(yara.mod!.is).toEqual(kiala.mod!.is);
    expect(yara.mod!.is).not.toEqual(truth(server));
    const said = server.all.length;
    tellAll(act(server, 'yara', 9, 'k9'));
    await clock.go(1000);
    expect(yara.mod!.is).toEqual(kiala.mod!.is);
    old.start();
    await clock.go(60_000);
    for (const p of phones) expect(p.mod!.is).toEqual(truth(server));
    expect(server.all.length).toBeLessThan(said + 4);
  });

  test('a key that is late is waited for from when this phone got the action, whatever its clock says', async () => {
    for (const ahead of [0, 4 * DAY, -4 * DAY]) {
      const { clock, server, phones: [yara, late] } = world(['yara', 'late']);
      for (const x of [1, 2, 3]) act(server, 'kiala', x, `k${x}`);
      await clock.go(5 * DAY);
      yara.ahead = ahead;
      yara.closed.set(2, clock.now + 40_000);
      yara.start();
      await clock.go(1000);
      late.from = 4;
      late.start();
      // It knows that it lacks one, and does not say to somebody else that this is all.
      await clock.go(30_000);
      expect({ ahead, whole: late.it!.whole() }).toEqual({ ahead, whole: false });
      await clock.go(60_000);
      yara.sync();
      await clock.go(60_000);
      expect({ ahead, yara: yara.mod!.is, late: late.mod!.is }).toEqual({ ahead, yara: truth(server), late: truth(server) });
    }
  });

  test('five phones, whatever happens to them, all have the same in the end', async () => {
    for (let round = 0; round < Number(process.env.ROUNDS ?? 400); round++) {
      let seed = (round + Number(process.env.FROM ?? 0)) * 7919 + 13;
      const luck = () => ((seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) >> 8) / (1 << 23);
      const pick = (n: number) => Math.floor(luck() * n);
      const { clock, server } = world(['a', 'b', 'c', 'd', 'e'], luck);
      // One of them is always there, as somebody has to have it all: the first one is never closed for longer than the server remembers.
      const [first, ...others] = phones;
      others.forEach((p) => { if (!pick(3)) p.from = 1 + pick(12); });
      phones.forEach((p) => { if (!pick(4)) p.ahead = (pick(9) - 3) * DAY; });
      first.start();
      const did: string[] = [];
      let k = 0;
      const late: Sealed[] = [];
      for (let i = 0; i < 60; i++) {
        const p = phones[pick(phones.length)];
        const what = pick(16);
        if (what < 7) {
          const it = act(server, p.name, pick(1000), `k${++k}`);
          for (const q of phones) {
            if (!pick(6) && q !== first) q.closed.set(it.seq, clock.now + pick(40_000));
            const line = pick(6);
            if (line < 4) q.hear(it);
            if (line === 4) late.push(it);
          }
        } else if (what === 7 && late.length) p.hear(late.splice(pick(late.length), 1)[0]);
        else if (what === 8) p.sync();
        else if (what === 9 || what === 10) { if (p.mod) p.stop(pick(3) === 0); }
        else if (what === 11 || what === 12) { if (!p.mod) p.start(); }
        else if (what === 13) p.online = p === first || !p.online;
        else if (what === 14 && first.mod && !pick(4)) { first.sync(); await clock.go(200); if (first.it?.whole()) server.forgot = Math.max(server.forgot, server.all.length - 3 - pick(6)); }
        did.push(`${p.name}${what}`);
        await clock.go(pick(3) ? pick(400) : pick(9000));
      }
      for (const p of phones) { p.online = true; if (!p.mod) p.start(); }
      // Long enough for the keys, for a question that was asked already to be asked again, and for an answer.
      for (let i = 0; i < 12; i++) { phones.forEach((p) => p.sync()); await clock.go(i < 8 ? 30_000 : 25 * 3600_000); }
      const is = truth(server);
      for (const p of phones) expect({ round, who: p.name, is: p.mod!.is, did: did.join(' ') }).toEqual({ round, who: p.name, is, did: did.join(' ') });
      // And what each one wrote down is what it shows.
      for (const p of phones) { p.stop(); p.start(); }
      await clock.go(200);
      for (const p of phones) expect({ round, who: p.name, is: p.mod!.is }).toEqual({ round, who: p.name, is });
    }
  }, 600_000);
});
