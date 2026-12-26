import { expect, test } from 'bun:test';
import { Hands } from '../../src/world/agent.ts';

const EMPTY = '{ "format": "zwo.world", "version": 1, "name": "x", "land": { "side": 80, "cells": 64, "water": 0, "beyond": "sea" }, "starts": [{ "at": [0, 0.6, 0] }] }';

test('a village beside a river, with a few words', async () => {
  const h = await Hands.open(EMPTY);
  h.ground([
    { tool: 'raise', along: [[-40, 10], [40, 14]], r: 5, by: -3 },
    { tool: 'paint', along: [[-20, -4], [0, -2], [20, -6]], r: 1.4, kind: 'path' },
    { tool: 'sow', mix: 'meadow', at: [0, -20], r: 12, many: 10 },
  ]);
  expect(h.doc.things.length).toBeGreaterThan(4);
  expect(h.ground([{ tool: 'flat', at: [20, -20], r: 12, to: 4 }])).toContain('is 4 m high now');
  const said = h.change({
    put: [
      { piece: 'house.round', at: [-10, -10], face: [0, 0], name: 'casa da Ana' },
      { piece: 'table', at: [4, -8] },
      { piece: 'cup', at: [4, -8] },
      { piece: 'bench', at: [-10, -4], face: 'casa da Ana', color: 'coral' },
    ],
  });
  expect(said).toContain('4 put or changed');
  const of = (piece: string) => h.doc.things.find((t) => t.piece === piece)!;
  expect(of('cup').at[1]).toBeCloseTo(of('table').at[1] + 0.78, 1);
  expect(of('bench').turn).toBe(180);
  h.change({ change: [{ id: of('bench').id, does: { sits: null, spin: { in: 4 } } }, { id: 'casa da Ana', at: [-12, -10] }] });
  expect(of('bench').does).toEqual({ spin: { in: 4 }, sits: false });
  expect(of('house.round').at[0]).toBe(-12);
  expect(h.tells({})).toContain('house.round');
  expect(h.tells({ name: 'casa da Ana' })).toContain('1 things');
  expect(h.check({})).toContain('Nothing is wrong');
});

test('what it says wrong is said to it, and nothing of it is done', async () => {
  const h = await Hands.open(EMPTY);
  const was = h.text;
  expect(() => h.change({ put: [{ piece: 'coin', at: [0, 3] }, { piece: 'tree.palmera', at: [1, 1] }] })).toThrow(/tree.palm/);
  expect(() => h.change({ put: [{ piece: 'coin', at: 'nowhere' }] })).toThrow(/nowhere/);
  expect(() => h.ground([{ tool: 'paint', at: [0, 0], kind: 'lava' }])).toThrow(/grass/);
  expect(h.text).toBe(was);
  expect(h.change({ put: [{ piece: 'coin', at: [0, 3], does: { spinn: { in: 3 } } }] })).toContain('Did you mean "spin"');
});

test('what nobody gets to is said with how much, and put right by its number', async () => {
  const h = await Hands.open(EMPTY);
  h.change({ put: [{ piece: 'coin', at: [10, 9, 0] }, { piece: 'pad.round', at: [5, 3, 5], name: 'a' }, { piece: 'pad.round', at: [15, 3, 5], name: 'b' }] });
  expect(h.check({})).toMatch(/1\. Nobody gets to Coin/);
  expect(h.check({ from: 'a', to: 'b' })).toContain('m across too much');
  expect(h.check({ fix: [1] })).toContain('Nothing is wrong');
});

test('the air, and where people begin', async () => {
  const h = await Hands.open(EMPTY);
  h.air({ look: 'sunset', haze: 0.7, wind: 4, name: 'Aldeia', starts: [{ at: [3, 4], turn: 90 }, { at: [-3, 4] }] });
  expect(h.doc.sky).toMatchObject({ look: 'sunset', haze: 0.7, wind: 1 });
  expect(h.doc.name).toBe('Aldeia');
  expect(h.doc.starts.map((s) => [s.at[0], s.at[2], s.turn])).toEqual([[3, 4, 90], [-3, 4, 0]]);
  const was = h.text;
  expect(() => h.air({ look: 'rainy', name: 'x' })).toThrow(/storm/);
  expect(h.text).toBe(was);
});

test('the rules, in the words of the file', async () => {
  const h = await Hands.open(EMPTY);
  expect(h.change({ rules: { wins: { who: 'first' } } })).toContain('nowhere to arrive');
  expect(h.change({ put: [{ piece: 'gate.finish', at: [0, 20] }, { piece: 'coin', at: [3, 3] }], rules: { wins: { who: 'most' }, lives: { n: 2 } } })).toContain('"of":"moedas"');
  expect(h.doc.rules).toEqual({ wins: { who: 'most', of: 'moedas' }, lives: { n: 2 } });
  h.change({ rules: { lives: null, podium: false } });
  expect(h.doc.rules).toEqual({ wins: { who: 'most', of: 'moedas' }, podium: false });
  expect(h.tells({})).toContain('Rules: {"wins"');
  h.change({ rules: null });
  expect(h.doc.rules).toBeUndefined();
  expect(h.text).not.toContain('rules');
});

test('no more than fit are put, and a file of a newer kit is left as it is', async () => {
  const many = Array.from({ length: 4000 }, (_, i) => ({ id: `q${i.toString(36)}`, piece: 'coin', at: [i % 30, 1, 0] }));
  const h = await Hands.open(JSON.stringify({ format: 'zwo.world', version: 1, name: 'x', things: many }));
  expect(() => h.change({ remove: [many[0].id], put: [{ piece: 'coin', at: [0, 1, 0] }, { piece: 'coin', at: [1, 1, 0] }] })).toThrow(/no room/);
  expect(h.doc.things.length).toBe(4000);
  expect(Hands.open('{ "format": "zwo.world", "version": 2, "things": [] }')).rejects.toThrow(/newer kit/);
});
