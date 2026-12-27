/** The small parts that a room is made of, each by itself. */
import { describe, expect, test } from 'bun:test';

import { cells, type Written } from '@/data/web-games/room-cells';
import { roomClock, steadily } from '@/data/web-games/room-clock';
import { isKey, readPacket, writePacket } from '@/data/web-games/room-packet';
import { jump, keepAhead, newVoice, remember, since, tidy } from '@/data/web-games/room-voice';

import { luck } from './support/room-net';

describe('what is kept', () => {
  const w = (n: number, by: string, value?: unknown): Written => ({ n, by, value, text: value === undefined ? undefined : JSON.stringify(value) });
  const some = () => cells({ size: 1000, keys: 10 });

  test('the last one written wins, whatever the order it comes in, and so does the sum', () => {
    const dice = luck(5);
    // Three who write at the same moments.
    const writes = Array.from({ length: 60 }, (_, i) => [`k${i % 5}`, w(Math.floor(i / 3), 'abc'[i % 3], i % 7 ? i : undefined)] as const);
    const ends = Array.from({ length: 50 }, () => {
      const it = some();
      for (const [key, x] of writes.map((x) => [dice.next(), x] as const).sort(([a], [b]) => a - b).map(([, x]) => x)) it.put(key, x, true, 0);
      return JSON.stringify([it.live().sort(), it.sum()]);
    });
    expect(new Set(ends).size).toBe(1);
    expect(JSON.parse(ends[0])[0]).toEqual([['k0', 55], ['k2', 57], ['k3', 58], ['k4', 59]]);
  });

  test('what came fast is seen, does not count, and goes if nothing firm follows', () => {
    const it = some();
    it.put('x', w(1, 'a', 1), true, 0);
    const sum = it.sum();
    expect(it.put('x', w(2, 'a', 2), false, 100)).toBe('new');
    expect(it.live()).toEqual([['x', 2]]);
    expect(it.sum()).toBe(sum);
    expect(it.loosen(() => true, 100)).toEqual([]);
    expect(it.loosen(() => true, 101)).toEqual(['x']);
    expect(it.live()).toEqual([['x', 1]]);
  });

  test('there is room for so much, and what is taken out makes room again', () => {
    const it = cells({ size: 100, keys: 3 });
    expect(it.put('a', w(1, 'a', 'x'.repeat(80)), true, 0)).toBe('new');
    expect(it.put('b', w(1, 'a', 'x'.repeat(80)), true, 0)).toBe('full');
    it.put('a', w(2, 'a'), true, 0);
    expect(it.live()).toEqual([]);
    expect(it.put('b', w(1, 'a', 'x'.repeat(80)), true, 0)).toBe('new');
    // Whoever is late with what was there before does not bring it back.
    expect(it.put('a', w(1, 'a', 1), true, 0)).toBe('old');
    it.put('c', w(1, 'a', 1), true, 0);
    expect(it.put('d', w(1, 'a', 1), true, 0)).toBe('full');
    it.sweep(3);
    expect(it.put('d', w(1, 'a', 1), true, 0)).toBe('new');
    for (const key of ['b', 'c', 'd']) it.put(key, w(9, 'a'), true, 0);
    it.sweep(10);
    expect([it.size(), it.sum(), it.empty()]).toEqual([0, 0, true]);
  });
});

describe('the clock of a room', () => {
  const at = (from = 0) => {
    const phone = { t: from };
    return { phone, clock: roomClock(() => phone.t) };
  };

  test('gets to where the host\'s is little by little, and never goes back', () => {
    const { phone, clock } = at();
    clock.set(1000);
    let was = clock.read();
    for (let i = 0; i < 200; i++) {
      phone.t += 50;
      if (i % 20 === 0) clock.measured(1000 + phone.t - 400, 40);
      const is = clock.read();
      expect(is).toBeGreaterThan(was);
      was = is;
    }
    expect(Math.abs(was - (1000 + phone.t - 380))).toBeLessThan(2);
  });

  test('far behind, it goes there at once', () => {
    const { phone, clock } = at();
    clock.set(0);
    phone.t = 1000;
    clock.measured(41_000, 0);
    expect(clock.read()).toBe(41_000);
  });

  test('a look that took long does not spoil a better one', () => {
    const { phone, clock } = at();
    clock.set(0, 500);
    clock.measured(0, 20);
    phone.t = 1000;
    clock.measured(1000 - 300, 900);
    phone.t = 9000;
    expect(Math.abs(clock.read() - 9010)).toBeLessThan(5);
  });

  test('it counts while the phone sleeps, and nobody can set it back', () => {
    const phone = { day: 1_700_000_000_000, ran: 5000 };
    const now = steadily(() => phone.day, () => phone.ran);
    const from = now();
    phone.day += 3000;
    phone.ran += 3000;
    expect(now() - from).toBe(3000);
    // Asleep for forty seconds: only the day went on.
    phone.day += 40_000;
    expect(now() - from).toBe(43_000);
    // Somebody sets the phone's time an hour back.
    phone.day -= 3_600_000;
    phone.ran += 1000;
    expect(now() - from).toBe(44_000);
  });
});

describe('a line', () => {
  const x = (k: number, at = 0) => ({ said: ['m', k] as ['m', number], size: 10, at });

  test('the last of it can be said again, from a place or from a time', () => {
    const v = newVoice(1);
    for (let i = 1; i <= 300; i++) remember(v, x(i, i));
    expect([v.got, v.top, v.log.length]).toEqual([300, 300, 256]);
    expect(since(v, 298)).toMatchObject({ first: 299, said: [x(299, 299), x(300, 300)] });
    expect(since(v, 0).first).toBe(45);
    expect(since(v, 0, 290)).toMatchObject({ first: 290 });
    expect(since(v, 300)).toEqual({ first: 301, said: [] });
  });

  test('what comes before its turn waits, and there is a limit to it', () => {
    const v = newVoice(1);
    for (let i = 5; i < 5000; i++) keepAhead(v, i, x(i));
    expect(v.ahead.size).toBe(512);
    jump(v, 100);
    expect([v.got, v.log.length, Math.min(...v.ahead.keys())]).toEqual([100, 0, 101]);
    v.got = 1000;
    tidy(v);
    expect(v.ahead.size).toBe(0);
  });

  test('another that takes its place remembers what the game was told', () => {
    const v = newVoice(7);
    v.told = 40;
    const other = newVoice(9, 3, v);
    expect(other.told).toBe(3);
    expect(newVoice(7, 0, other).told).toBe(40);
    expect(newVoice(7, 12, v).told).toBe(40);
  });
});

describe('a packet', () => {
  test('is read as it was written', () => {
    const packet = {
      life: 1700000000000,
      line: { first: 7, said: [['m', { a: [1, null] }] as ['m', unknown], 0 as const, ['s', 'k', 12, 'v'] as ['s', string, number, unknown], ['o', 'gone', 13] as ['o', string, number]] },
      fast: { turn: 3, said: [['m', 'psst', 1] as ['m', unknown, 1]] },
      ask: { ping: 12.5, you: 1 as const, has: { who: [5, 6] as const } },
      give: { room: [4, 5] as const, has: { who: [5, 6, 7] as const }, time: 9.5, shared: [['k', 12, 'who', 'v'] as const, ['gone', 13, 'who'] as const], own: {}, runs: [['who', 5, 6, [['m', 1] as ['m', unknown]]] as const] },
    };
    expect(readPacket(writePacket(packet as never))).toEqual(packet as never);
  });

  test('somebody can be called like something that every object has', () => {
    const read = readPacket('{"life":1,"beat":{"room":[1,1],"top":0,"own":0,"ping":1,"time":1,"sum":0,"has":{"toString":[5,6]},"echo":{}}}');
    expect(read?.beat?.has?.toString as unknown).toEqual([5, 6]);
    expect(read?.beat?.has?.constructor).toBeUndefined();
    expect(readPacket('{"life":1,"beat":{"room":[1,1],"top":0,"own":0,"ping":1,"time":1,"sum":0,"has":{"__proto__":[5,6]},"echo":{}}}')).toBeNull();
  });

  test('a value that is null is not the same as nothing', () => {
    const read = readPacket('{"life":1,"line":[1,["s","k",1,null],["s","k",2]]}');
    expect(read?.line?.said).toEqual([['s', 'k', 1, null], ['s', 'k', 2]]);
  });

  test('names are in any language, in one line, and not too long', () => {
    for (const ok of ['x', 'pontos', 'jogada nº 3', 'posição', '点', 'a'.repeat(64)]) expect(isKey(ok)).toBe(true);
    for (const no of ['', 'a'.repeat(65), 'a\n', '\u0000', '__proto__', 7, null, undefined, {}]) expect(isKey(no)).toBe(false);
  });
});
