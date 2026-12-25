import { describe, expect, test } from 'bun:test';

import { keyKeeper, readTalk, type KeyKeeper, type KeyTalk } from '@/data/web-games/table-key';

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
  const log: { from: string; to?: string; talk: KeyTalk }[] = [];
  const add = (who: string) => {
    const keeper = keyKeeper({
      table: 'T', me: who, now: () => t,
      seat: () => seats[who],
      others: () => [...here].filter((w) => w !== who && here.has(who)).map((w) => ({ who: w, seat: seats[w] })),
      sealTo: async (to, text) => {
        if (broken.has(`${who}>${to}`)) throw new Error('no session');
        return JSON.stringify({ to, from: who, text });
      },
      openFrom: async (from, box) => {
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
  return { come, go, run, kids, keepers, broken, log, here, dice, after };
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
    const box = (from: string) => JSON.stringify({ to: 'nzinga', from, text: JSON.stringify({ zwo: 'table-key', table: 'T', key: other }) });
    await p.keepers.get('nzinga')!.hear('tina', { t: 'key', box: box('tina') });
    await p.keepers.get('nzinga')!.hear('out', { t: 'key', box: box('out') });
    expect(p.kids()[0]).toBe(kid);
    expect(p.keepers.get('nzinga')!.find('nothing')).toBeUndefined();
  });
});
