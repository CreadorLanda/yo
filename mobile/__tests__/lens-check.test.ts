import { beforeAll, describe, expect, test } from 'bun:test';
import CanvasKitInit from 'canvaskit-wasm';

import { checkFilter, isTable, type Files } from '../data/lens/check';
import { lineOf } from '../data/lens/lines';

let compile: (sksl: string) => string | null;
beforeAll(async () => {
  const ck = await CanvasKitInit();
  compile = (sksl) => {
    let said: string | null = null;
    ck.RuntimeEffect.Make(sksl, (e) => {
      said = e;
    })?.delete();
    return said;
  };
});

const GRAIN = `uniform shader image;
uniform float amount;
uniform float2 size;
half4 main(float2 at) {
  return image.eval(at) * half(amount) + half4(half3(at.x / size.x), 0.0) * 0.0;
}`;
const RECIPE = `{
  "format": "zwo.filter", "version": 1,
  "steps": [
    { "lut": "look.png", "with": { "amount": "$strength" } },
    {
      "shader": "grain.sksl",
      "with": { "amount": 0.3 }
    }
  ],
  "controls": [
    { "id": "strength", "name": { "pt": "Força", "en": "Strength" }, "min": 0, "max": 1, "start": 0.8 }
  ]
}`;

type Given = { recipe?: string; shader?: string; size?: { width: number; height: number } | null; more?: Record<string, string> };
const check = ({ recipe = RECIPE, shader = GRAIN, size = { width: 1024, height: 32 }, more = {} }: Given = {}) => {
  const all: Record<string, string> = { 'filter.json': recipe, 'grain.sksl': shader, 'look.png': '', 'look.jpg': '', 'paper.webp': '', ...more };
  const files: Files = { has: (p) => p in all, text: (p) => all[p] ?? null, sizeOf: () => size };
  return checkFilter({ files, compile });
};
const said = (given: Given) => check(given).findings.map((f) => `${f.level} ${f.rule} ${f.path}:${f.line}`);

test('a good filter has nothing to say, and is ready to be drawn', () => {
  const { findings, filter, program } = check();
  expect(findings).toEqual([]);
  expect(filter?.steps.length).toBe(2);
  expect(program?.stages.length).toBe(2);
});

describe('each finding has its file and its line', () => {
  test('in the recipe', () => {
    expect(said({ recipe: '{ "format": ' })).toEqual(['error filter.shape filter.json:1']);
    expect(said({ recipe: RECIPE.replace('"look.png"', '"Look.png"') })).toEqual(['error filter.shape filter.json:4']);
    expect(said({ recipe: RECIPE.replace('0.3', '"$other"') })).toEqual(['error filter.shape filter.json:7']);
    expect(said({ recipe: RECIPE.replace('"start": 0.8', '"start": 8') })).toEqual(['error filter.shape filter.json:11']);
  });
  test('in the shader, as the compiler counts', () => {
    expect(said({ shader: GRAIN.replace('half(amount)', 'half(amont)') })).toEqual(['error filter.shader grain.sksl:5']);
    expect(said({ shader: GRAIN.replace('uniform float2 size;', '#define X 1\nuniform float2 size;') })).toEqual(['error filter.shader grain.sksl:3']);
    expect(said({ shader: '' })).toEqual(['error filter.shader grain.sksl:1']);
  });
  test('between the two', () => {
    expect(said({ shader: GRAIN.replace('uniform float amount;', 'uniform float amount;\nuniform float speed;').replace('half(amount)', 'half(amount * speed)') })).toEqual(['error filter.shader grain.sksl:3']);
    expect(said({ shader: GRAIN.replace('float amount', 'float3 amount').replace('half(amount)', 'half(amount.x)') })).toEqual(['error filter.shader filter.json:7']);
    expect(said({ recipe: RECIPE.replace('"amount": 0.3', '"amount": 0.3, "old": 1') })).toEqual(['hint filter.unused filter.json:7']);
    expect(said({ recipe: RECIPE.replace('"$strength"', '1') })).toEqual(['hint filter.unused filter.json:11']);
  });
  test('in the pictures', () => {
    expect(said({ size: { width: 1000, height: 32 } })).toEqual(['error filter.picture filter.json:4']);
    expect(said({ size: { width: 4096, height: 64 } })).toEqual(['error filter.picture filter.json:4']);
    expect(said({ size: null })).toEqual(['error filter.picture filter.json:4']);
    expect(said({ recipe: RECIPE.replace('look.png', 'look.jpg') })).toEqual(['error filter.picture filter.json:4']);
  });
});

describe('what would stop a phone never gets to one', () => {
  const looks = (n: number) => `uniform shader image;\nhalf4 main(float2 at) {\n  half4 c = half4(0.0);\n  for (int i = 0; i < ${n}; i++) c += image.eval(at + float2(i, 0.0));\n  return c / ${n}.0;\n}`;
  const alone = RECIPE.replace(/\s*"with": \{ "amount": 0.3 \}/, '').replace('"grain.sksl",', '"grain.sksl"');
  test('too many looks at the picture, in one step or in all of them', () => {
    expect(said({ recipe: alone, shader: looks(61) })).toEqual([]);
    expect(said({ recipe: alone, shader: looks(62) })).toEqual(['error filter.slow grain.sksl:0']);
    const four = `{ "format": "zwo.filter", "version": 1, "steps": [${Array(4).fill('{ "shader": "grain.sksl" }').join(',')}] }`;
    expect(said({ recipe: four, shader: looks(16) })).toEqual([]);
    expect(said({ recipe: four, shader: looks(17) })).toEqual(['error filter.slow grain.sksl:0']);
  });
  test('too much work with none of them, and a word of warning before that', () => {
    const work = (n: number) => `uniform shader image;\nhalf4 main(float2 at) {\n  float v = 0.0;\n  for (int i = 0; i < ${n}; i++) v += sin(v + float(i));\n  return image.eval(at) * half(v);\n}`;
    expect(said({ recipe: alone, shader: work(50) })).toEqual([]);
    expect(said({ recipe: alone, shader: work(200) })).toEqual(['warning filter.slow grain.sksl:0']);
    expect(check({ recipe: alone, shader: work(200) }).program).not.toBeNull();
    expect(said({ recipe: alone, shader: work(1000) })).toEqual(['error filter.slow grain.sksl:0']);
    expect(said({ recipe: alone, shader: work(100_000) })).toContain('error filter.slow grain.sksl:0');
    expect(check({ recipe: alone, shader: work(100_000) }).program).toBeNull();
  });
  test('a loop that nobody knows the end of', () => {
    expect(said({ recipe: alone, shader: looks(8).replace('i < 8', 'i < int(at.x)') })).toEqual(['error filter.shader grain.sksl:4']);
  });
  test('a shader too long to compile in time', () => {
    expect(said({ recipe: alone, shader: `${looks(1)}\n// ${'x'.repeat(17_000)}` })).toEqual(['error filter.shader grain.sksl:0']);
  });
});

test('what comes from other kinds of shader is explained', () => {
  const fix = (shader: string) => check({ shader }).findings[0].fix.en;
  expect(fix(GRAIN.replace('at.x / size.x', 'at.x / iResolution.x'))).toContain('uniform float2 size');
  expect(fix(GRAIN.replace('image.eval(at)', 'texture2D(image, at)'))).toContain('image.eval(at)');
  expect(fix(GRAIN.replace('at.x / size.x', 'gl_FragCoord.x'))).toContain('half4 main(float2 at)');
});

test('everything is said in both languages, with what to do', () => {
  const all = [{ recipe: '{' }, { recipe: '{}' }, { shader: '' }, { shader: GRAIN.replace('half(amount)', 'x') }, { size: null }, { size: { width: 3000, height: 3000 } }, { recipe: RECIPE.replace('"$strength"', '1') }].flatMap((g) => check(g).findings);
  expect(all.length).toBeGreaterThan(6);
  for (const { message, fix } of all) for (const words of [message.pt, message.en, fix.pt, fix.en]) {
    expect(words.length).toBeGreaterThan(8);
    expect(words).not.toMatch(/undefined|\[object|!$/);
  }
});

test('the shapes that a table of colours may have', () => {
  for (const [w, h] of [[512, 512], [256, 16], [289, 17], [1024, 32], [1089, 33], [2025, 45]]) expect(isTable(w, h)).toBe(true);
  for (const [w, h] of [[256, 256], [32, 1024], [1024, 33], [64, 8], [1, 1], [0, 0]]) expect(isTable(w, h)).toBe(false);
});

test('the line of a place in a text that somebody wrote by hand', () => {
  const text = '{\n  "a": [1,\n 2, { "b": "x\\"}y",\n   "c": null }],\n  "d": {}\n}';
  expect(lineOf(text, [])).toBe(1);
  expect(lineOf(text, ['a'])).toBe(2);
  expect(lineOf(text, ['a', 1])).toBe(3);
  expect(lineOf(text, ['a', 2, 'c'])).toBe(4);
  expect(lineOf(text, ['d'])).toBe(5);
  // What is missing is said where it should have been.
  expect(lineOf(text, ['a', 2, 'z'])).toBe(3);
  expect(lineOf(text, ['nowhere', 3])).toBe(1);
  for (const bad of ['', '{', '{"a"', '[[[', '{"a":}', '"']) expect(lineOf(bad, ['a', 0])).toBeGreaterThanOrEqual(1);
});

/** Thirty-two pictures, each as large as one may be, weigh half a megabyte in the package and half a gigabyte on the phone. */
test('all the pictures together are held to what the memory of a phone can take', () => {
  const images = (n: number) => Object.fromEntries(['a', 'b', 'c', 'd'].map((k, i) => [k, `${n * 4 + i}.webp`]));
  const looks = `${['a', 'b', 'c', 'd'].map((k) => `uniform shader ${k};`).join('\n')}\nuniform shader image;\nhalf4 main(float2 at) { return image.eval(at) + a.eval(at) + b.eval(at) + c.eval(at) + d.eval(at); }`;
  const said = (steps: number, side: number) => {
    const text = JSON.stringify({ format: 'zwo.filter', version: 1, steps: Array.from({ length: steps }, (_, n) => ({ shader: 'a.sksl', images: images(n) })) });
    const { findings } = checkFilter({ files: { has: () => true, text: (p) => (p === 'filter.json' ? text : looks), sizeOf: () => ({ width: side, height: side }) }, compile });
    return findings.filter((f) => f.rule === 'filter.picture').map((f) => f.message.en);
  };
  expect(said(8, 2048)).toEqual(['The pictures of the filter have 134.3 million points, and the most is 16.']);
  expect(said(8, 700)).toEqual([]);
  // One that is used twice is one picture.
  const twice = JSON.stringify({ format: 'zwo.filter', version: 1, steps: Array.from({ length: 6 }, () => ({ picture: 'one.webp' })) });
  expect(checkFilter({ files: { has: () => true, text: () => twice, sizeOf: () => ({ width: 2048, height: 2048 }) }, compile }).findings).toEqual([]);
});
