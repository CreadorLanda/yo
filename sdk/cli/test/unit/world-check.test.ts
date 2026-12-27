import { expect, test } from 'bun:test';
import { PIECES } from '../../../world/src/pieces/index.ts';
import { lookAt } from '../../src/world/check.ts';
import { Doc } from '../../src/world/doc.ts';
import { Shapes, Space } from '../../src/world/space.ts';
import { cut, paste } from '../../src/world/things.ts';
import { atOnce } from '../../src/world/wrong.ts';

const world = (things: string[]) => `{\n  "format": "zwo.world", "version": 1, "name": "x",\n  "land": { "side": 40, "cells": 32, "water": null, "beyond": "hills" },\n  "starts": [{ "at": [0, 0, 0] }],\n  "things": [\n    ${things.join(',\n    ')}\n  ]\n}\n`;

test('zwo check says what is wrong in a world, with its line, and never refuses it', async () => {
  const text = world(['{ "id": "a", "piece": "tree.plam", "at": [1, 0, 1] }', '{ "id": "b", "piece": "crate", "at": [3, 0, 3], "does": { "mov": {} } }', '{ "id": "c", "piece": "coin", "at": [0, 50, 9] }']);
  const all = await lookAt(text, 'src/a.world.json');
  expect(all.map((f) => [f.rule, f.level, f.line])).toEqual([
    ['world.piece.unknown', 'warning', 6],
    ['world.field.unknown', 'hint', 7],
    ['world.reach.no', 'warning', 8],
  ]);
  expect(all[0].fix.en).toContain('tree.palm');
  expect(all[2].spot).toMatchObject({ file: 'src/a.world.json', line: 8 });
  // While somebody is making it, what nobody gets to is seen in the editor.
  expect(await lookAt(text, 'x', { walk: false })).toHaveLength(2);
  expect(await lookAt(world(['{ "id": "c", "piece": "coin", "at": [0, 1, 9] }']), 'x')).toEqual([]);
  expect((await lookAt('{ not a world', 'x')).map((f) => f.rule)).toEqual(['world.json.broken']);
});

test('a copy of a thing has what this kit does not know of the first one', () => {
  const doc = new Doc(world(['{ "id": "a", "piece": "bench", "at": [1, 0, 1], "glow": 3 }']), () => 0);
  const [id] = paste(doc, cut(doc, ['a']), [1, 0, 0], PIECES);
  expect(JSON.parse(doc.text).things[1]).toEqual({ id, piece: 'bench', at: [2, 0, 1], glow: 3 });
});

test('what gives something that the rules do not count is said, and made to count', async () => {
  const doc = new Doc(world(['{ "id": "a", "piece": "coin", "at": [1, 1, 1] }', '{ "id": "b", "piece": "star", "at": [3, 1, 3] }']));
  const space = await Space.open(doc, new Shapes(PIECES));
  const said = () => atOnce(space, 'en').filter((w) => w.rule === 'rules.worth');
  expect(said()).toEqual([]);
  doc.setRules({ wins: { who: 'most', of: 'moedas' } });
  expect(said().map((w) => [w.ids, w.say.en])).toEqual([[['b'], 'Only moedas count, and this gives something else: Star.']]);
  said()[0].fix!.does(doc);
  expect(doc.thing('b')!.does).toEqual({ take: { gives: { moedas: 5 } } });
  expect(said()).toEqual([]);
});

test('a rule that needs somebody to fall, where nobody can, is said', async () => {
  const doc = new Doc(world(['{ "id": "a", "piece": "crate", "at": [1, 0, 1] }']));
  const space = await Space.open(doc, new Shapes(PIECES));
  const said = () => atOnce(space, 'en').some((w) => w.rule === 'rules.nofall');
  doc.setRules({ wins: { who: 'last' } });
  expect(said()).toBe(true);
  doc.put({ ...doc.thing('a')!, does: { hurt: {} } });
  expect(said()).toBe(false);
  doc.undo();
  // Where there is water it counts by itself, and where somebody said that people swim one touch makes it count.
  doc.setLand({ ...doc.land!, water: 0 });
  expect(said()).toBe(false);
  doc.setRules({ water: { is: 'swim' } });
  atOnce(space, 'en').find((w) => w.rule === 'rules.nofall')!.fix!.does(doc);
  expect(doc.rules).toEqual({ wins: { who: 'last' }, water: { is: 'fall' } });
  expect(said()).toBe(false);
});
