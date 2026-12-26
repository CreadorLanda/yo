import { describe, expect, test } from 'bun:test';

import { keyKeeper, readTalk, type KeyKeeper, type KeyTalk } from '@/data/web-games/table-key';
import { keyFrom, makeKey, type TableKey } from '@/data/web-games/sealed';

import { luck } from './support/room-net';

/** Phones at a table that pass each other the key, in a time of its own. The session between two of them may be broken. */
function phones(seed: number, seats: Record<string, number | null>) {
  const dice = luck(seed);
  let t = 0;
  let n = 0;
  const jobs: { at: number; n: number; run: () => void }[] = [];
  const after = (ms: number, run: () => void) => void jobs.push({ at: t + ms, n: n++, run });
  const here = new Set<string>();
  const broken = new Set<string>();
  const keepers = new Map<string, KeyKeeper>();
  /** The version of the table, and which one each phone was told of. */
  let version = 1;
  const knows = new Map<string, number>();
  const opened: string[] = [];
  const log: { from: string; to?: string; talk: KeyTalk }[] = [];
  const add = (who: string) => {
    const keeper = keyKeeper({
      table: 'T', me: who, now: () => t,
      version: () => knows.get(who) ?? version,
      seat: () => seats[who],
      others: () => [...here].filter((w) => w !== who && here.has(who)).map((w) => ({ who: w, seat: seats[w] })),
      sealTo: async (to, text) => {
        if (broken.has(`${who}>${to}`)) throw new Error('no session');
        return JSON.stringify({ to, from: who, text });
      },
      openFrom: async (from, box) => {
        opened.push(`${from}>${who}`);
        const b = JSON.parse(box) as { to: string; from: string; text: string };
        if (b.to !== who || b.from !== from || broken.has(`${from}>${who} deaf`)) throw new Error('not for me');
        return b.text;
      },
      say: (talk, to) => {
        if (seats[who] === null) throw new Error(`${who} only watches, and spoke`);
        log.push({ from: who, to, talk });
        for (const w of here) if (w !== who && (!to || to === w)) after(dice.between(20, 250), () => here.has(w) && void keepers.get(w)!.hear(who, readTalk(JSON.parse(JSON.stringify(talk)))!));
      },
      got: () => {},
    });
    keepers.set(who, keeper);
    return keeper;
  };
  const come = (who: string) => {
    const keeper = keepers.get(who) ?? add(who);
    here.add(who);
    keeper.open();
    for (const w of here) if (w !== who) {
      keeper.came(w);
      after(dice.between(5, 120), () => here.has(w) && here.has(who) && keepers.get(w)!.came(who));
    }
  };
  const go = (who: string) => {
    here.delete(who);
    for (const w of here) keepers.get(w)!.went(who);
  };
  /** Leaves the table for good. The server tells the others, not all at the same moment. */
  const leave = (who: string) => {
    go(who);
    const now = ++version;
    for (const w of here) {
      if (!knows.has(w)) knows.set(w, now - 1);
      after(dice.between(5, 900), () => {
        knows.set(w, Math.max(now, knows.get(w)!));
        keepers.get(w)!.gone();
      });
    }
  };
  const run = async (ms: number) => {
    const end = t + ms;
    while (t < end) {
      t += 50;
      for (const job of jobs.filter((j) => j.at <= t).sort((a, b) => a.at - b.at || a.n - b.n)) {
        jobs.splice(jobs.indexOf(job), 1);
        job.run();
      }
      for (const w of here) keepers.get(w)!.tick();
      // Sealing and opening take a moment of their own.
      for (let i = 0; i < 6; i++) await Promise.resolve();
    }
  };
  const kids = () => [...here].map((w) => keepers.get(w)!.key?.kid);
  return { come, go, leave, run, opened, version: () => version, kids, keepers, broken, log, here, dice, after };
}

describe('the key of a table', () => {
  test('whoever opened the table makes it, and gives it to each one who comes, once', async () => {
    const p = phones(1, { nzinga: 0, beto: 1, yara: 2, tina: null });
    p.come('nzinga');
    p.keepers.get('nzinga')!.begin();
    for (const who of ['beto', 'yara', 'tina']) {
      p.come(who);
      await p.run(600);
    }
    await p.run(3000);
    expect(new Set(p.kids()).size).toBe(1);
    expect(p.kids()[0]).toBeDefined();
    const given = p.log.filter((x) => x.talk.t === 'key');
    expect(given.map((x) => `${x.from}>${x.to}`)).toEqual(['nzinga>beto', 'nzinga>yara', 'nzinga>tina']);
    // Nothing of it is ever said to everybody.
    expect(p.log.filter((x) => !x.to).every((x) => x.talk.t !== 'key')).toBe(true);
  });

  test('when that one is gone, the next one gives it', async () => {
    const p = phones(2, { nzinga: 0, beto: 1, yara: 2 });
    p.come('nzinga');
    p.keepers.get('nzinga')!.begin();
    p.come('beto');
    await p.run(1500);
    const kid = p.kids()[0];
    p.go('nzinga');
    p.come('yara');
    await p.run(1500);
    expect(p.kids()).toEqual([kid, kid]);
  });

  test('two who opened at once end up with the same one, and whoever watches has it too', async () => {
    for (let seed = 1; seed <= 30; seed++) {
      const p = phones(seed, { nzinga: 0, beto: 1, tina: null });
      for (const who of ['nzinga', 'beto']) {
        p.come(who);
        p.keepers.get(who)!.begin();
      }
      p.come('tina');
      await p.run(4000);
      expect(new Set(p.kids()).size, `seed ${seed}: ${p.kids()}`).toBe(1);
      // What was sealed with the other one still opens.
      expect(p.kids()[0]).toBeDefined();
    }
  });

  test('nobody has one: the lowest seat makes it', async () => {
    const p = phones(3, { nzinga: 0, beto: 1, yara: 2 });
    for (const who of ['yara', 'beto', 'nzinga']) p.come(who);
    await p.run(9000);
    expect(new Set(p.kids()).size).toBe(1);
    expect(p.kids()[0]).toBeDefined();
    // One alone does not wait for anybody.
    const alone = phones(4, { nzinga: 0 });
    alone.come('nzinga');
    await alone.run(1500);
    expect(alone.kids()[0]).toBeDefined();
  });

  test('a phone that was installed again, or whose session broke, is given it by another way', async () => {
    const p = phones(5, { nzinga: 0, beto: 1, yara: 2 });
    p.come('nzinga');
    p.keepers.get('nzinga')!.begin();
    p.come('beto');
    await p.run(1500);
    // Nzinga cannot seal anything for Yara: after a while Beto does.
    p.broken.add('nzinga>yara');
    p.come('yara');
    await p.run(2500);
    expect(new Set(p.kids()).size).toBe(1);

    // What she is given does not open the first time: she says that she has none, and is given it again.
    const q = phones(6, { nzinga: 0, yara: 1 });
    q.come('nzinga');
    q.keepers.get('nzinga')!.begin();
    q.broken.add('nzinga>yara deaf');
    q.come('yara');
    await q.run(2000);
    expect(q.kids()[1]).toBeUndefined();
    q.broken.clear();
    await q.run(5000);
    expect(new Set(q.kids()).size).toBe(1);
  });

  test('people who come and go all the time, and in the end all have the same', async () => {
    for (let seed = 1; seed <= 60; seed++) {
      const seats: Record<string, number | null> = { nzinga: 0, beto: 1, yara: 2, kiala: 3, tina: null, nelo: null };
      const p = phones(seed, seats);
      const all = Object.keys(seats);
      p.come('nzinga');
      p.keepers.get('nzinga')!.begin();
      for (let i = 0; i < 12; i++) {
        const who = p.dice.pick(all);
        if (!p.here.has(who)) p.come(who);
        else if (p.here.size > 1 && p.dice.chance(0.5)) p.go(who);
        await p.run(p.dice.between(50, 1500));
      }
      for (const who of all) if (!p.here.has(who)) p.come(who);
      await p.run(9000);
      expect(new Set(p.kids()).size, `seed ${seed}: ${p.kids()}`).toBe(1);
      expect(p.kids()[0]).toBeDefined();
      // And nobody was drowned in keys.
      expect(p.log.filter((x) => x.talk.t === 'key').length).toBeLessThan(60);
    }
  });

  test('what is not of this, or is from somebody who is not there or only watches, is nothing', async () => {
    for (const raw of [null, 7, 'x', {}, { t: 'key' }, { t: 'key', box: 7 }, { t: 'key', box: 'x'.repeat(9000) }, { t: 'gave', to: 1, kid: 'a' }, { t: 'gave', to: 'a', kid: 'x'.repeat(30) }]) expect(readTalk(raw)).toBeNull();
    const p = phones(7, { nzinga: 0, tina: null, out: 1 });
    p.come('nzinga');
    p.keepers.get('nzinga')!.begin();
    p.come('tina');
    await p.run(1000);
    const [kid] = p.kids();
    const other = Buffer.from(new Uint8Array(32)).toString('base64url');
    const box = (from: string) => JSON.stringify({ to: 'nzinga', from, text: JSON.stringify({ zwo: 'table-key', table: 'T', key: other, gen: 1 }) });
    await p.keepers.get('nzinga')!.hear('tina', { t: 'key', box: box('tina') });
    await p.keepers.get('nzinga')!.hear('out', { t: 'key', box: box('out') });
    expect(p.kids()[0]).toBe(kid);
    expect(p.keepers.get('nzinga')!.find('nothing')).toBeUndefined();
  });

  /** A key as somebody at the table would make it on purpose, in a box that opens. */
  const made = (gen: number, many = 4000) => Array.from({ length: many }, () => makeKey(gen)).sort((a, b) => (a.kid < b.kid ? -1 : 1));
  const boxOf = (from: string, to: string, k: TableKey, gen = k.gen) =>
    JSON.stringify({ to, from, text: JSON.stringify({ zwo: 'table-key', table: 'T', key: Buffer.from(k.key).toString('base64url'), gen, has: ['nzinga', 'beto', 'mal'] }) });

  test('somebody hands different keys to two people, and the two still end with the same one', async () => {
    for (let seed = 1; seed <= 20; seed++) {
      const p = phones(seed, { nzinga: 0, beto: 1, mal: 2 });
      p.come('nzinga');
      p.keepers.get('nzinga')!.begin();
      p.come('beto');
      p.come('mal');
      await p.run(3000);
      const keys = made(1).slice(0, 16).reverse();
      for (const [i, k] of keys.entries()) {
        const to = i % 2 ? 'nzinga' : 'beto';
        void p.keepers.get(to)!.hear('mal', { t: 'key', box: boxOf('mal', to, k) });
        // And says that they have been given what they were not.
        void p.keepers.get('nzinga')!.hear('mal', { t: 'gave', to: 'beto', kid: k.kid });
        await p.run(1000);
      }
      // Each hears the other seal with something, as they do every second.
      for (let i = 0; i < 40; i++) {
        const [a, b] = ['nzinga', 'beto'].map((w) => p.keepers.get(w)!);
        for (const [who, it, other] of [['beto', a, b], ['nzinga', b, a]] as const) {
          if (it.find(other.key!.kid)) it.spoke(who, other.key!.kid);
          else it.strange(who, other.key!.kid);
        }
        await p.run(1000);
      }
      const [a, b] = ['nzinga', 'beto'].map((w) => p.keepers.get(w)!.key!.kid);
      expect(a, `seed ${seed}`).toBe(b);
    }
  });

  test('who leaves for good has no key of what is said after, whatever they gave before', async () => {
    for (let seed = 1; seed <= 40; seed++) {
      const p = phones(seed, { nzinga: 0, beto: 1, yara: 2, tina: null, mal: 3 });
      p.come('nzinga');
      p.keepers.get('nzinga')!.begin();
      for (const who of ['beto', 'yara', 'tina', 'mal']) p.come(who);
      await p.run(3000);
      const had = p.keepers.get('nzinga')!.key!;
      // The best that somebody can do: the lowest name of thousands, and one that says that it is from later.
      const [low] = made(1);
      const later = keyFrom(low.key, 9)!;
      for (const to of ['nzinga', 'beto']) {
        void p.keepers.get(to)!.hear('mal', { t: 'key', box: boxOf('mal', to, low) });
        await p.run(1500);
        void p.keepers.get(to)!.hear('mal', { t: 'key', box: boxOf('mal', to, low, 9) });
      }
      await p.run(3000);
      expect(p.kids()).not.toContain(later.kid);
      p.leave('mal');
      await p.run(6000);
      expect(new Set(p.kids()).size, `seed ${seed}: ${p.kids()}`).toBe(1);
      expect([had.kid, low.kid, later.kid]).not.toContain(p.kids()[0]!);
      expect(p.keepers.get('beto')!.key!.gen).toBe(p.version());
      // What was on its way under the last one still opens.
      expect(p.keepers.get('beto')!.find(low.kid) ?? p.keepers.get('beto')!.find(had.kid)).toBeDefined();
    }
  });

  test('the lowest seat is hanging when somebody leaves: the next one makes the new key', async () => {
    const p = phones(9, { nzinga: 0, beto: 1, yara: 2 });
    p.come('nzinga');
    p.keepers.get('nzinga')!.begin();
    p.come('beto');
    p.come('yara');
    await p.run(2000);
    const [, kid] = p.kids();
    p.keepers.get('nzinga')!.tick = () => {};
    p.leave('yara');
    await p.run(6000);
    expect(p.kids()[1]).not.toBe(kid);
    expect(new Set(p.kids()).size).toBe(1);
  });

  test('boxes that open for nobody are opened one at a time, and ever more seldom', async () => {
    const p = phones(8, { nzinga: 0, mal: 1 });
    p.come('nzinga');
    p.keepers.get('nzinga')!.begin();
    p.come('mal');
    await p.run(2000);
    p.opened.length = 0;
    for (let i = 0; i < 60 * 20; i++) {
      for (let j = 0; j < 3; j++) void p.keepers.get('nzinga')!.hear('mal', { t: 'key', box: 'junk' });
      await p.run(50);
    }
    expect(p.opened.length).toBeLessThan(9);
    // The last one is kept, so one of theirs that is good is only late.
    const [low] = made(1);
    void p.keepers.get('nzinga')!.hear('mal', { t: 'key', box: boxOf('mal', 'nzinga', low) });
    await p.run(33_000);
    expect(p.kids()[0]).toBe(low.kid);
  });
});
