import { describe, expect, test } from 'bun:test';

import { filesOf, lookAtFilter, readFilter } from '../data/creations/filter';

const FILES = ['look.png', 'grain.sksl', 'paper.webp', 'frame.webp', 'thumb.webp', 'art/leak.png'];
const inside = (path: string) => FILES.includes(path);
const IDENTITY = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];
const strength = { id: 'strength', name: { pt: 'Força', en: 'Strength' }, min: 0, max: 1, start: 0.8 };

/** The example of the contract, with something changed. */
const recipe = (more: Record<string, unknown> = {}) => ({
  format: 'zwo.filter',
  version: 1,
  steps: [
    { matrix: IDENTITY },
    { lut: 'look.png', with: { amount: '$strength' } },
    { shader: 'grain.sksl', images: { paper: 'paper.webp' }, with: { amount: 0.3, tint: [1, 0.5, 0.2] } },
    { picture: 'frame.webp', fit: 'cover', blend: 'over' },
  ],
  controls: [strength],
  thumbnail: 'thumb.webp',
  ...more,
});
const wrongOf = (raw: unknown) => lookAtFilter(typeof raw === 'string' ? raw : JSON.stringify(raw), inside).wrong.map((w) => `${w.what} ${w.at.join('.')}`);
const step = (s: unknown) => wrongOf(recipe({ steps: [s] }));

test('the example of the contract is read whole', () => {
  const filter = readFilter(JSON.stringify(recipe()), inside)!;
  expect(filter.steps.map((s) => s.kind)).toEqual(['matrix', 'lut', 'shader', 'picture']);
  expect(filter.steps[0]).toEqual({ kind: 'matrix', matrix: IDENTITY, amount: 1 });
  expect(filter.steps[1]).toEqual({ kind: 'lut', lut: 'look.png', amount: { control: 'strength' } });
  expect(filter.steps[2]).toEqual({ kind: 'shader', shader: 'grain.sksl', images: { paper: 'paper.webp' }, values: { amount: 0.3, tint: [1, 0.5, 0.2] }, linear: false });
  expect(filter.steps[3]).toEqual({ kind: 'picture', picture: 'frame.webp', fit: 'cover', blend: 'over', amount: 1 });
  expect(filter.controls).toEqual([strength]);
  expect(filter.thumbnail).toBe('thumb.webp');
  expect(filesOf(filter)).toEqual({ shaders: ['grain.sksl'], pictures: ['look.png', 'paper.webp', 'frame.webp'] });
});

test('what is left out has a sensible value', () => {
  const filter = readFilter(JSON.stringify({ format: 'zwo.filter', version: 1, steps: [{ picture: 'frame.webp' }] }), inside)!;
  expect(filter).toEqual({ steps: [{ kind: 'picture', picture: 'frame.webp', fit: 'cover', blend: 'over', amount: 1 }], controls: [] });
});

describe('what is wrong is said, and spoils the whole recipe', () => {
  test('something that is not a recipe', () => {
    for (const text of ['', '{', 'null', '[]', '3', '"filter"', ' '.repeat(70_000)]) expect(wrongOf(text)).toEqual(['text ']);
    expect(wrongOf(recipe({ format: 'zwo.theme' }))).toEqual(['format format']);
    expect(wrongOf(recipe({ version: 2 }))).toEqual(['format version']);
    expect(readFilter('{', inside)).toBeNull();
  });
  test('steps: none, too many, two things at once, or nothing known', () => {
    expect(wrongOf(recipe({ steps: [] }))).toEqual(['steps steps']);
    expect(wrongOf(recipe({ steps: Array(9).fill({ matrix: IDENTITY }) }))).toEqual(['steps steps']);
    expect(wrongOf(recipe({ steps: { 0: 'x' } }))).toEqual(['steps steps']);
    expect(step({ matrix: IDENTITY, lut: 'look.png' })).toEqual(['step steps.0']);
    expect(step({ blur: 3 })).toEqual(['step steps.0']);
    expect(step(null)).toEqual(['step steps.0']);
  });
  test('a matrix that is not twenty numbers, or that would burn everything', () => {
    for (const matrix of [IDENTITY.slice(1), [...IDENTITY, 0], IDENTITY.map(String), [...IDENTITY.slice(1), 256], 'x']) expect(step({ matrix })).toEqual(['matrix steps.0.matrix']);
    // JSON has no NaN and no endless number, but it has this one.
    expect(wrongOf(JSON.stringify(recipe({ steps: [{ matrix: IDENTITY }] })).replace('[1,', '[1e999,'))).toEqual(['matrix steps.0.matrix']);
  });
  test('a path that leaves the package, or that it does not have', () => {
    for (const lut of ['../look.png', '/etc/passwd', 'https://x.y/look.png', 'a\\b.png', '', 7, null]) expect(step({ lut, matrix: undefined })).toEqual([lut === null ? 'step steps.0' : 'lut steps.0.lut']);
    expect(step({ lut: 'Look.png' })).toEqual(['missing steps.0.lut']);
    expect(step({ shader: 'look.png' })).toEqual(['shader steps.0.shader']);
    expect(step({ shader: 'other.sksl' })).toEqual(['missing steps.0.shader']);
    expect(wrongOf(recipe({ thumbnail: 'http://a.b' }))).toEqual(['thumbnail thumbnail']);
  });
  test('names that a card keeps for itself, or that are already taken', () => {
    for (const name of ['image', 'size', 'time', 'seed', 'touch', 'a__b', '2x', 'a-b', 'a b', 'x'.repeat(33), 'constructor()']) {
      expect(step({ shader: 'grain.sksl', images: { [name]: 'paper.webp' } })).toEqual([`image-name steps.0.images.${name}`]);
      expect(step({ shader: 'grain.sksl', with: { [name]: 1 } })).toEqual([`value steps.0.with.${name}`]);
    }
    expect(step({ shader: 'grain.sksl', images: { a: 'paper.webp' }, with: { a: 1 } })).toEqual(['image-name steps.0.images.a']);
    expect(step({ shader: 'grain.sksl', images: Object.fromEntries('abcde'.split('').map((k) => [k, 'paper.webp'])) })).toEqual(['images steps.0.images']);
  });
  test('a name that every object already has is only a name', () => {
    const text = JSON.stringify(recipe({ steps: [{ shader: 'grain.sksl', with: { x: 1 } }] })).replace('"x"', '"__proto__"');
    expect(wrongOf(text)).toEqual(['value steps.0.with.__proto__']);
    expect(({} as { x?: number }).x).toBeUndefined();
  });
  test('values: too many, too large, of a control that is not there', () => {
    for (const v of ['strength', '$other', '$', true, [], [1, 2, 3, 4, 5], ['1'], 1e7, {}, null]) expect(step({ shader: 'grain.sksl', with: { v } })).toEqual(['value steps.0.with.v']);
    expect(step({ lut: 'look.png', with: { strength: 1 } })).toEqual(['value steps.0.with.strength']);
    expect(step({ lut: 'look.png', with: { amount: [1, 2] } })).toEqual(['value steps.0.with.amount']);
    expect(step({ shader: 'grain.sksl', with: Object.fromEntries(Array.from({ length: 17 }, (_, i) => [`v${i}`, 1])) })).toEqual(['values steps.0.with']);
  });
  test('controls that say too little, or the same twice', () => {
    const control = (more: object) => wrongOf(recipe({ steps: [{ matrix: IDENTITY }], controls: [{ ...strength, ...more }] }));
    for (const more of [{ id: 'size' }, { id: '' }, { name: 'Força' }, { name: { fr: 'Force' } }, { min: 1 }, { start: 2 }, { start: undefined }, { max: '1' }]) expect(control(more)).toEqual(['control controls.0']);
    expect(wrongOf(recipe({ controls: [strength, strength] }))).toEqual(['control controls.1']);
    expect(wrongOf(recipe({ steps: [{ matrix: IDENTITY }], controls: Array.from({ length: 9 }, (_, i) => ({ ...strength, id: `c${i}` })) }))).toEqual(['controls controls']);
  });
  test('a name in one language does for both, and a long one is cut: the phone shows what there is', () => {
    const named = (name: object) => readFilter(JSON.stringify(recipe({ steps: [{ matrix: IDENTITY }], controls: [{ ...strength, name }] })), inside)!.controls[0].name;
    expect(named({ pt: 'Força' })).toEqual({ pt: 'Força', en: 'Força' });
    expect(named({ pt: 'x'.repeat(60), en: 'x' }).pt.length).toBeLessThanOrEqual(40);
  });
  test('how a picture lies', () => {
    expect(step({ picture: 'frame.webp', fit: 'stretch' })).toEqual(['fit steps.0.fit']);
    expect(step({ picture: 'frame.webp', blend: 'burn' })).toEqual(['blend steps.0.blend']);
    expect(step({ shader: 'grain.sksl', linear: 'yes' })).toEqual(['linear steps.0.linear']);
  });
  test('everything at once, and not only the first thing', () => {
    expect(wrongOf(recipe({ steps: [{ matrix: [] }, { lut: 'no.png' }, { picture: 'frame.webp', fit: 'x' }], controls: [{ id: 'a' }] }))).toEqual(['control controls.0', 'matrix steps.0.matrix', 'missing steps.1.lut', 'fit steps.2.fit']);
  });
});
