import { beforeAll, describe, expect, mock, test } from 'bun:test';
import CanvasKitInit, { type CanvasKit, type Image } from 'canvaskit-wasm';
import { readFileSync } from 'node:fs';

import { filterPackage, recipeOf, TABLE_FILE, tableFile } from '../data/creations/filter-package';
import { readFilter, type Filter } from '../data/creations/filter';
import { checkFilter } from '../data/lens/check';
import { CONTROLS, curveOf, DEVELOP, developer, isUntouched, placesOf, readDevelop, UNTOUCHED, type Develop } from '../data/lens/develop';
import { makeLens } from '../data/lens/draw';
import { canvasTools, type CanvasTools } from '../data/lens/kit-canvas';
import { makeProgram, type Program } from '../data/lens/program';

mock.module('../data/db/creations', () => ({ listNotes: async () => ({}), saveNote: async () => {}, wipeCreations: async () => {} }));
const { readMadeHere } = await import('../data/lens/made-here');

let ck: CanvasKit;
let kit: CanvasTools;
beforeAll(async () => {
  ck = await CanvasKitInit();
  kit = canvasTools(ck);
});

const SOME: Record<string, Develop> = {
  nothing: UNTOUCHED,
  bright: { ...UNTOUCHED, light: 0.6, contrast: 0.4, highlights: -0.7, shadows: 0.5, warmth: 0.5, tint: -0.3, colour: 0.6 },
  dark: { ...UNTOUCHED, light: -0.5, contrast: -0.6, highlights: 0.8, shadows: -0.6, warmth: -0.8, tint: 0.6, colour: -0.5, fade: 0.7 },
  curved: { ...UNTOUCHED, colour: -1, curve: [0.08, 0.16, 0.55, 0.84, 0.95] },
  all: { light: 1, contrast: 1, highlights: 1, shadows: 1, warmth: 1, tint: 1, colour: 1, fade: 1, grain: 0, edge: 0, curve: [0.3, 0.1, 0.9, 0.4, 1] },
};

/** Every colour of a cube of 13, as one picture. */
const EACH = 13;
const WIDE = EACH * EACH;
function cube(): { image: Image; points: Uint8Array } {
  const points = new Uint8Array(WIDE * EACH * 4);
  for (let i = 0; i < WIDE * EACH; i++) {
    const of = [i % EACH, Math.floor((i % WIDE) / EACH), Math.floor(i / WIDE)].map((v) => Math.round((v / (EACH - 1)) * 255));
    points.set([...of, 255], i * 4);
  }
  return { points, image: ck.MakeImage({ width: WIDE, height: EACH, colorType: ck.ColorType.RGBA_8888, alphaType: ck.AlphaType.Unpremul, colorSpace: ck.ColorSpace.SRGB }, points, WIDE * 4)! };
}

function drawn(program: Program, pictures: Image[], controls: number[], frame: Image): Uint8Array {
  const [width, height] = [frame.width(), frame.height()];
  const lens = makeLens(kit, program, pictures);
  let out: Uint8Array | null = null;
  lens.draw(frame, { width, height, time: 0, seed: 0, touch: null, controls }, (shader) => {
    const image = kit.flat(shader, { width, height });
    out = image.readPixels(0, 0, { width, height, colorType: ck.ColorType.RGBA_8888, alphaType: ck.AlphaType.Unpremul, colorSpace: ck.ColorSpace.SRGB }) as Uint8Array;
    image.delete();
  });
  lens.drop();
  return out!;
}

const DRAFT: Filter = {
  steps: [{ kind: 'shader', shader: 'd.sksl', images: {}, linear: false, values: Object.fromEntries(CONTROLS.filter((c) => c.id !== 'grain' && c.id !== 'edge').map((c) => [c.id, { control: c.id }])) }],
  controls: [...CONTROLS],
};
const farthest = (a: ArrayLike<number>, b: ArrayLike<number>) => {
  let far = 0;
  for (let i = 0; i < a.length; i++) far = Math.max(far, Math.abs(a[i] - b[i]));
  return far;
};

describe('a filter made on the phone', () => {
  test('with nothing touched, changes nothing', () => {
    const at = developer(UNTOUCHED);
    for (const c of [[0, 0, 0], [1, 1, 1], [0.2, 0.5, 0.9], [0.99, 0.01, 0.5]]) at(c[0], c[1], c[2]).forEach((v, i) => expect(v).toBeCloseTo(c[i], 6));
    expect(isUntouched(UNTOUCHED)).toBe(true);
    expect(isUntouched(SOME.curved)).toBe(false);
  });

  test('is on the card what it is in the sums, and in the table that is kept', () => {
    const { program } = makeProgram({ filter: DRAFT, textOf: () => DEVELOP });
    const { image, points } = cube();
    for (const [name, d] of Object.entries(SOME)) {
      const at = developer(d);
      const sums = new Uint8Array(points.length);
      for (let i = 0; i < points.length; i += 4) sums.set([...at(points[i] / 255, points[i + 1] / 255, points[i + 2] / 255).map((v) => Math.round(v * 255)), 255], i);
      const card = drawn(program!, [], placesOf(d), image);
      expect(`${name}: ${farthest(card, sums) <= 1}`).toBe(`${name}: true`);

      const { recipe, shaders } = recipeOf(d);
      const kept = makeProgram({ filter: readFilter(JSON.stringify(recipe), () => true)!, textOf: (p) => shaders[p] ?? null }).program!;
      const table = drawn(kept, [ck.MakeImageFromEncoded(tableFile(d))!], [1], image);
      // Between two colours of the table a straight line is drawn, and only with every
      // slider at its end does a curve bend so much inside of one that it is seen.
      if (name === 'all') expect(card.reduce((sum, v, i) => sum + Math.abs(v - table[i]), 0) / card.length).toBeLessThan(2.5);
      else expect(`${name}: ${farthest(table, card) <= 4}`).toBe(`${name}: true`);
    }
    image.delete();
  });

  test('has a curve that goes through its points, and never past them', () => {
    const points = [0, 0.1, 0.8, 0.82, 1];
    const at = curveOf(points);
    points.forEach((y, i) => expect(at(i / 4)).toBeCloseTo(y, 9));
    let before = 0;
    for (let i = 0; i <= 400; i++) {
      const v = at(i / 400);
      expect(v >= before - 1e-9 && v <= 1).toBe(true);
      before = v;
    }
  });

  test('goes to the gallery as a package that has nothing to be told', () => {
    const picture = new Uint8Array(readFileSync('assets/lens/grain.png'));
    const files = filterPackage({ ...SOME.bright, grain: 0.4, edge: 0.3 }, { id: 'filtro.ana.sol', release: '1.0.0', name: 'Sol', about: { pt: 'Luz da tarde.', en: 'Late light.' }, category: 'color' }, { icon: picture, after: picture, before: picture, grain: picture });
    const text = (path: string) => (files.has(path) ? new TextDecoder().decode(files.get(path)) : null);
    const compile = (sksl: string) => {
      let said: string | null = null;
      ck.RuntimeEffect.Make(sksl, (e) => {
        said = e;
      })?.delete();
      return said;
    };
    const { findings, program } = checkFilter({ files: { has: (p) => files.has(p), text, sizeOf: (p) => (p === TABLE_FILE ? { width: 1024, height: 32 } : { width: 192, height: 192 }) }, compile });
    expect(findings).toEqual([]);
    expect(program?.pictures).toEqual([TABLE_FILE, 'grain.png']);
    expect(JSON.parse(text('zwo-mod.json')!).filter).toBe('filter.json');
  });
});

describe('what was kept of them', () => {
  test('is read when it is whole, and left out when it is not', () => {
    const good = { id: 'mine.abc123', name: ' Sol ', develop: SOME.bright, at: 5, sent: { id: 'filtro.ana.sol', release: '1.2.0' } };
    expect(readMadeHere([good, { ...good, id: '../x' }, { ...good, develop: { ...SOME.bright, light: 3 } }, { ...good, develop: { ...SOME.bright, curve: [0, 1] } }, { ...good, name: '' }, null, 7])).toEqual([{ ...good, name: 'Sol' }]);
    expect(readMadeHere({})).toEqual([]);
    expect(readMadeHere([{ ...good, sent: { id: 'x', release: '1' } }])[0].sent).toBeUndefined();
    expect(readDevelop(JSON.parse(JSON.stringify(SOME.all)))).toEqual(SOME.all);
  });
});
