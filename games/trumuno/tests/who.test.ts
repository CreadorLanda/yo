import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { lookFor, readLook, writeLook } from '../../../sdk/world/src/look';
import { FOES, MATES } from '../src/act';
import { LEVELS } from '../src/levels';
import { makeLook } from '../src/look';
import { Match } from '../src/match';
import { pack, unpack } from '../src/message';
import { NAMES, opened } from '../src/people';
import { bodyOf, dressed, HAIR_OF, HAT_OF, heroOf, others, ourOwn } from '../src/who';

const look = makeLook({ dark: false, main: '#5B3DF5' });
const FANS = 6;
const YARA = '1.s2h7k3f1t8b0o4w1n27e1m0j1g2.D9553F.F1E7D2';
const file = readFileSync(path.join(import.meta.dir, '../assets/people.bin'));
const people = opened(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);

test('everything that somebody can have on is in the file, and nothing in it is broken', () => {
  const has = (all: { name: string }[], name: string | null) => name === null || all.some((x) => x.name === name);
  expect(people.heads.map((h) => h.name)).toEqual([...NAMES]);
  for (const h of HAIR_OF) expect(has(people.hairs, h), h).toBe(true);
  for (const h of HAT_OF) expect(has(people.wears, h), String(h)).toBe(true);
  for (const g of ['round', 'sun', 'square']) expect(has(people.glasses, g)).toBe(true);
  for (const g of ['hoops', 'studs', 'beads']) expect(has(people.earrings, g)).toBe(true);
  for (const { name, shapes } of [...people.heads, ...people.hairs, ...people.wears, ...people.glasses, ...people.earrings])
    for (const g of shapes) {
      const n = g.getAttribute('position').count;
      expect(Math.max(...(g.getIndex()!.array as Uint16Array)), name).toBeLessThan(n);
      g.computeBoundingBox();
      expect(g.boundingBox!.min.y, name).toBeGreaterThan(1.15);
      expect(g.boundingBox!.max.y, name).toBeLessThan(1.95);
    }
});

test('whoever shoots is their character, in the kit of the team', () => {
  const it = dressed(heroOf('yara', YARA), look);
  expect(it).toMatchObject({ hair: 'braids', hat: 'cap', glasses: 'round', earrings: 'hoops', beard: 0, number: 27, shirt: look.main, shorts: look.paper });
  expect(people.heads.find((h) => h.name === it.face)!.sex).toBe('f');
  expect(it.shoe).not.toBeNull();
  expect(dressed(heroOf('yara', YARA.replace('o4', 'o0')), look).shoe).toBeNull();
  expect(dressed(heroOf('yara', YARA.replace('g2', 'g1')), look)).toMatchObject({ hair: 'braids', hat: 'cap' });
  // Whatever a look has, there is something to draw.
  for (let i = 0; i < 400; i++) {
    const one = dressed(heroOf(`id${i}`, undefined), look);
    expect(people.heads.some((h) => h.name === one.face) && people.hairs.some((h) => h.name === one.hair)).toBe(true);
  }
});

test('what they said in Zwo comes before what they chose here, and whoever says nothing is always the same', () => {
  const plain = writeLook(lookFor('ana'));
  expect(heroOf('ana', YARA, 1).body).toBe(2);
  expect(heroOf('ana', plain, 1).body).toBe(1);
  expect(heroOf('ana', plain, 2).body).toBe(2);
  // Whoever would rather not say is not told what they are, but may choose.
  const quiet = YARA.replace('g2', 'g3');
  expect(heroOf('ana', quiet).body).toBe(bodyOf('ana'));
  expect(heroOf('ana', quiet, 1).body).toBe(1);
  const all = Array.from({ length: 400 }, (_, i) => bodyOf(`id${i}`));
  expect(all.filter((b) => b === 1).length).toBeGreaterThan(150);
  expect(all.filter((b) => b === 2).length).toBeGreaterThan(150);
});

test('the others are the same on both phones, and other people in the next play', () => {
  const hero = dressed(heroOf('yara', YARA), look);
  const of = (play: number) => others(play, FANS, hero, look);
  for (const l of LEVELS) expect(JSON.stringify(of(l.id))).toBe(JSON.stringify(of(l.id)));
  const faces = LEVELS.map((l) => of(l.id).slice(0, MATES + FOES).map((w) => `${w.face} ${w.hair}`).join());
  expect(new Set(faces).size).toBe(LEVELS.length);
  for (const l of LEVELS) {
    const all = of(l.id);
    expect(all).toHaveLength(MATES + FOES + 1 + FANS);
    // Nobody on the pitch is there twice, and nobody is the one who shoots.
    const pitch = all.slice(0, MATES + FOES);
    expect(new Set([hero, ...pitch].map((w) => w.face)).size).toBe(MATES + FOES + 1);
    const mates = [hero, ...all.slice(0, MATES)];
    expect(new Set(mates.map((w) => w.number)).size).toBe(MATES + 1);
    expect(new Set(all.slice(MATES, MATES + FOES).map((w) => w.number)).size).toBe(FOES);
    for (const w of all) {
      expect(w.size).toBeGreaterThan(0.85);
      expect(w.size).toBeLessThan(1.05);
      const her = people.heads.find((h) => h.name === w.face)!.sex === 'f';
      if (her) expect(w.beard).toBe(0);
    }
    expect(all[MATES + FOES]).toMatchObject({ face: 'manel', hair: 'bald', keeper: true });
  }
  expect(ourOwn(look)).toMatchObject({ face: 'kiame', number: 10 });
});

test('a goal in a message brings whoever scored it, when it fits and makes sense', () => {
  const as = { look: YARA, body: 2 as const };
  const m = new Match(LEVELS[0], () => {});
  const line = { t: 10, k: 'shot', to: 0, b: [0, 1000, 0], s: 2400, l: 'gA==' };
  const sent = (more: object) => unpack({ v: 1, play: 1, caps: 1, lines: [line], ...more });
  expect(pack(LEVELS[0], 1, m.drawn, as).as).toEqual(as);
  expect(sent({ as })?.as).toEqual(as);
  expect(sent({})?.as).toBeNull();
  for (const bad of [null, 5, { look: 'x', body: 1 }, { look: YARA, body: 3 }, { look: YARA }]) expect(sent({ as: bad })?.as).toBeNull();
  expect(readLook(sent({ as })!.as!.look).number).toBe(27);
});
