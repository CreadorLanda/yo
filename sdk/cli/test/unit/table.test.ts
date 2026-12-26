import { describe, expect, test } from 'bun:test';
import { isLook } from '@/data/character/look';
import type { RoomEvent } from '@/data/web-games/room';
import { skewOf } from '../../studio/phones/clocks.ts';
import { CHARACTERS, NAMES, playerId } from '../../studio/phones/people.ts';
import { Table } from '../../studio/phones/table.ts';
import { FakeClock, luckOf } from './time.ts';

type Told = RoomEvent[];
function sat(count: number, { seats = 8, seed = 7 }: { seats?: number; seed?: number } = {}) {
  const clock = new FakeClock();
  const table = new Table(() => seats, clock, luckOf(seed));
  const told = new Map<number, Told>();
  const sit = (id: number, watches = false) => {
    told.set(id, []);
    table.sit(id, { person: { id: `id-${id}`, name: NAMES[id - 1] }, net: 'good', watches, reached: true }, (events) =>
      told.get(id)!.push(...structuredClone(events)),
    );
  };
  for (let id = 1; id <= count; id++) {
    sit(id);
    clock.go(40);
  }
  clock.go(1500);
  const kinds = (id: number, kind: string) => told.get(id)!.filter((e) => e[0] === kind);
  const state = (id: number) => table.look(id)?.state;
  return { clock, table, told, sit, kinds, state };
}

describe('the table that the phones are at', () => {
  test('eight sit in the order they came, one of them decides, and all hear what one says', () => {
    const { table, clock, kinds, state } = sat(8);
    expect([...table.now.get().seated.values()]).toEqual(Array(8).fill('sits'));
    expect([...table.now.get().decides]).toEqual([1]);
    for (let id = 1; id <= 8; id++) expect(table.seenBy(id)!.people).toHaveLength(8);
    table.do(3, [
      ['msg', { ball: 1 }],
      ['set', 'round', 2],
    ]);
    clock.go(600);
    for (let id = 1; id <= 8; id++) {
      expect(kinds(id, 'msg')).toEqual(id === 3 ? [] : [['msg', 'id-3', { ball: 1 }]]);
      expect(state(id)).toEqual({ round: 2 });
    }
    expect(table.words.get().rows).toMatchObject([{ from: 3, to: null, text: '{"ball":1}' }]);
  });

  test('whoever finds no seat watches, says nothing, and sits when somebody gets up', () => {
    const { table, clock, kinds, state } = sat(3, { seats: 2 });
    expect([...table.now.get().seated.values()]).toEqual(['sits', 'sits', 'watches']);
    table.do(3, [
      ['set', 'round', 9],
      ['msg', 'let me in'],
    ]);
    clock.go(800);
    expect([state(1), kinds(1, 'msg')]).toEqual([{}, []]);
    table.leave(1);
    clock.go(1500);
    expect([...table.now.get().seated]).toEqual([
      [2, 'sits'],
      [3, 'sits'],
    ]);
    expect(kinds(3, 'seat')).toContainEqual(['seat', 'id-3', 0]);
    table.do(3, [['set', 'round', 9]]);
    clock.go(800);
    expect(state(2)).toEqual({ round: 9 });
  });
  test('whoever chose to watch does not get a seat by itself, and gives up the one they had', () => {
    const { table, clock } = sat(3, { seats: 2 });
    table.watch(1, true);
    clock.go(500);
    expect([...table.now.get().seated]).toEqual([
      [1, 'watches'],
      [2, 'sits'],
      [3, 'sits'],
    ]);
    table.leave(2);
    clock.go(1500);
    expect(table.now.get().seated.get(1)).toBe('watches');
    table.watch(1, false);
    clock.go(500);
    expect(table.now.get().seated.get(1)).toBe('sits');
  });

  test('a call over the game of the one who decides: the next one does, and all of it is there when the call ends', () => {
    const { table, clock, kinds, state } = sat(3);
    table.sleep(1, true);
    clock.go(8000);
    expect([...table.now.get().decides]).toEqual([2]);
    expect(kinds(2, 'out')).toEqual([['out', 'id-1', true]]);
    table.do(2, [
      ['set', 'round', 4],
      ['msg', 'now'],
    ]);
    clock.go(1000);
    expect([state(1), state(3)]).toEqual([{}, { round: 4 }]);
    table.sleep(1, false);
    clock.go(3000);
    expect(state(1)).toEqual({ round: 4 });
    expect(kinds(1, 'msg')).toEqual([['msg', 'id-2', 'now']]);
    expect(table.now.get().decides.size).toBe(1);
    expect(table.seenBy(1)!.host).toBe(table.seenBy(3)!.host);
  });

  test('a fall of ten seconds loses nothing: what was said meanwhile comes, and the seat is still there', () => {
    const { table, clock, kinds, state } = sat(3);
    table.reach(2, false);
    expect(table.now.get().seated.get(2)).toBe('fell');
    for (let i = 0; i < 10; i++) {
      table.do(1, [
        ['msg', i],
        ['set', 'ball', i],
      ]);
      clock.go(1000);
    }
    // Only their network fell: a game keeps their place.
    expect(kinds(3, 'out')).toEqual([['out', 'id-2', true]]);
    expect(state(2)).toEqual({});
    table.reach(2, true);
    clock.go(3000);
    expect(table.now.get().seated.get(2)).toBe('sits');
    expect(kinds(2, 'back')).toEqual([['back', { missed: false }]]);
    expect(kinds(2, 'msg').map((e) => e[2])).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(state(2)).toEqual({ ball: 9 });
  });
  test('after a longer one the seat went to somebody else, and the game is told that the room is over for it', () => {
    const { table, clock, kinds } = sat(3, { seats: 2 });
    table.reach(1, false);
    clock.go(50_000);
    expect(table.now.get().seated.get(3)).toBe('sits');
    expect(kinds(1, 'end')).toEqual([]);
    table.reach(1, true);
    expect(kinds(1, 'end')).toEqual([['end', 'lost']]);
    expect(table.has(1)).toBe(false);
  });
  test('when whoever decides falls, the next one does, and there is one again when they are back', () => {
    const { table, clock } = sat(3);
    table.reach(1, false);
    clock.go(7000);
    expect([...table.now.get().decides]).toEqual([2]);
    table.reach(1, true);
    clock.go(4000);
    expect(table.now.get().decides.size).toBe(1);
  });

  test('a page that is opened anew finds the room as it was left, with the same luck', () => {
    const { table, clock, told, state } = sat(2);
    table.do(1, [
      ['set', 'round', 4],
      ['mine', 'x', 12],
    ]);
    clock.go(800);
    const first = told.get(2)!.find((e) => e[0] === 'here')![1] as { seed: number };
    const [, here] = table.here(2)! as [
      'here',
      { me: string; seat: number; people: { id: string }[]; host: string; state: object; mine: object; seed: number; clock: number },
    ];
    expect(here).toMatchObject({ me: 'id-2', seat: 1, host: 'id-1', state: { round: 4 }, mine: { 'id-1': { x: 12 } }, seed: first.seed });
    expect(here.people.map((p) => p.id).sort()).toEqual(['id-1', 'id-2']);
    expect(JSON.stringify(here)).not.toContain('phone-');
    expect(state(2)).toEqual({ round: 4 });
    expect(table.here(5)).toBeNull();
  });

  test('phones have clocks that do not agree, and a room gives all of them the same time', () => {
    const { table } = sat(4);
    expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map(skewOf)).size).toBe(8);
    const times = [1, 2, 3, 4].map((id) => table.look(id)!.time);
    expect(Math.max(...times) - Math.min(...times)).toBeLessThan(40);
  });

  test('what is counted is what went over the network, and it stops with the last one who leaves', () => {
    const { table, clock } = sat(3);
    for (let i = 0; i < 65; i++) {
      table.do(1, [['msg', 'x'.repeat(100)]]);
      clock.go(100);
    }
    const rate = table.rates.get().all;
    expect(rate.get(1)!.said).toBeCloseTo(10, 0);
    expect(rate.get(1)!.out.letters).toBeGreaterThan(1000);
    expect(rate.get(2)!.in.letters).toBeGreaterThan(rate.get(2)!.out.letters);
    for (const id of [1, 2, 3]) table.leave(id);
    clock.go(1100);
    expect(table.rates.get().all.size).toBe(0);
    clock.go(60_000);
    expect(table.now.get().seated.size).toBe(0);
  });
  test('on a bad network all of them end with the same, whatever was lost', () => {
    const { table, clock, state } = sat(4, { seed: 91 });
    for (const id of [2, 3]) table.link(id, 'bad');
    for (let i = 0; i < 80; i++) {
      table.do(1 + (i % 4), [
        ['set', 'ball', i],
        ['set', `k${i % 5}`, i],
      ]);
      clock.go(120);
    }
    clock.go(12_000);
    for (const id of [2, 3, 4]) expect(state(id)).toEqual(state(1)!);
    expect(state(1)!.ball).toBe(79);
  });
});

test('somebody has one id in a game, another in the next, and it says nothing of who they are', async () => {
  const [a, again, other, somebody] = await Promise.all([
    playerId('ao.yara.dots', 'u1'),
    playerId('ao.yara.dots', 'u1'),
    playerId('ao.yara.snake', 'u1'),
    playerId('ao.yara.dots', 'u2'),
  ]);
  expect(a).toMatch(/^[A-Z2-7]{20}$/);
  expect(again).toBe(a);
  expect(new Set([a, other, somebody]).size).toBe(3);
  // What the server and the app count for the same words.
  const { createHash } = await import('node:crypto');
  const bits = [...createHash('sha256').update('zwo.player\nao.yara.dots\nu1').digest()].map((b) => b.toString(2).padStart(8, '0')).join('');
  expect(a).toBe(Array.from({ length: 20 }, (_, i) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'[parseInt(bits.slice(i * 5, i * 5 + 5), 2)]).join(''));
});

test('somebody who made their character anew is the new one for everybody at the table', () => {
  const { table, clock, kinds } = sat(2);
  const look = '1.s2h7k0f3t8b0o4w5n10.D9553F.F1E7D2';
  table.named(1, { ...table.personOf(1)!, look });
  clock.go(500);
  for (const id of [1, 2]) expect(kinds(id, 'in').at(-1)).toMatchObject(['in', { id: 'id-1', name: NAMES[0], look, seat: 0 }]);
});

test('the eight of the Studio are looks, and no two are the same', () => {
  expect(CHARACTERS.every(isLook)).toBe(true);
  expect(new Set(CHARACTERS).size).toBe(NAMES.length);
});
