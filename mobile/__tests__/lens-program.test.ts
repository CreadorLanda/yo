import { beforeAll, describe, expect, test } from 'bun:test';
import CanvasKitInit, { type CanvasKit, type Image } from 'canvaskit-wasm';

import type { Filter, Step } from '../data/creations/filter';
import { BadShader, makeLens } from '../data/lens/draw';
import { canvasTools, type CanvasTools } from '../data/lens/kit-canvas';
import { laid, makeProgram, numbersOf, written, type Moment } from '../data/lens/program';

let ck: CanvasKit;
let kit: CanvasTools;
beforeAll(async () => {
  ck = await CanvasKitInit();
  kit = canvasTools(ck);
});

const IDENTITY = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];
const filter = (steps: Step[], controls: Filter['controls'] = []): Filter => ({ steps, controls });
const control = (id: string, start = 0.5) => ({ id, name: { pt: id, en: id }, min: 0, max: 1, start });
const shader = (more: Partial<Extract<Step, { kind: 'shader' }>> = {}): Step => ({ kind: 'shader', shader: 'a.sksl', images: {}, values: {}, linear: false, ...more });
const made = (steps: Step[], text = '', controls: Filter['controls'] = []) => makeProgram({ filter: filter(steps, controls), textOf: () => text });

type Points = { points: number[][]; width: number };
const imageOf = ({ points, width }: Points): Image => {
  const height = points.length / width;
  return ck.MakeImage({ width, height, colorType: ck.ColorType.RGBA_8888, alphaType: ck.AlphaType.Premul, colorSpace: ck.ColorSpace.SRGB }, new Uint8Array(points.flatMap(([r, g, b, a = 255]) => [r, g, b, a])), width * 4)!;
};
const moment = (width: number, height: number, more: Partial<Moment> = {}): Moment => ({ width, height, time: 0, seed: 0, touch: null, controls: [], ...more });

/** What each point comes out as. */
function draw({ program, wrong }: ReturnType<typeof makeProgram>, frame: Points, pictures: Points[] = [], more: Partial<Moment> = {}): number[][] {
  if (!program) throw new Error(JSON.stringify(wrong));
  const size = { width: frame.width, height: frame.points.length / frame.width, ...more };
  const lens = makeLens(kit, program, pictures.map(imageOf));
  const image = imageOf(frame);
  let out: number[][] = [];
  lens.draw(image, moment(size.width, size.height, { controls: program.starts, ...more }), (s) => {
    const drawn = kit.flat(s, size);
    const p = drawn.readPixels(0, 0, { width: size.width, height: size.height, colorType: ck.ColorType.RGBA_8888, alphaType: ck.AlphaType.Premul, colorSpace: ck.ColorSpace.SRGB }) as Uint8Array;
    out = Array.from({ length: p.length / 4 }, (_, i) => [...p.slice(i * 4, i * 4 + 4)]);
    kit.drop(drawn);
  });
  kit.drop(image);
  lens.drop();
  return out;
}
const near = (a: number[], b: number[], most = 1) => a.every((v, i) => Math.abs(v - (b[i] ?? 255)) <= most);
const one = (c: number[]): Points => ({ points: [c], width: 1 });

describe('each kind of step', () => {
  test('a matrix, and how much of it there is', () => {
    const swap: Step = { kind: 'matrix', matrix: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0], amount: 1 };
    expect(near(draw(made([swap]), one([200, 100, 40]))[0], [40, 100, 200])).toBe(true);
    expect(near(draw(made([{ ...swap, amount: 0.5 }]), one([200, 100, 40]))[0], [120, 100, 120])).toBe(true);
    const lifted: Step = { kind: 'matrix', matrix: IDENTITY.map((v, i) => (i % 5 === 4 && i < 15 ? 0.1 : v)), amount: 1 };
    expect(near(draw(made([lifted]), one([0, 100, 255]))[0], [26, 126, 255])).toBe(true);
    // Half there: the colours of what can be seen through are worked on whole, and given back with how much there is of them.
    expect(near(draw(made([lifted]), one([50, 50, 50, 128]))[0], [63, 63, 63, 128], 2)).toBe(true);
  });
  test('a table of colours that changes nothing changes nothing, in both shapes', () => {
    const strip: Points = { points: Array.from({ length: 16 * 256 }, (_, i) => [((i % 256) % 16) * 17, Math.floor(i / 256) * 17, Math.floor((i % 256) / 16) * 17]), width: 256 };
    for (const c of [[0, 0, 0], [255, 255, 255], [200, 100, 40], [13, 77, 240]]) expect(near(draw(made([{ kind: 'lut', lut: 'l.png', amount: 1 }]), one(c), [strip])[0], c, 2)).toBe(true);
    const square: Points = { points: Array.from({ length: 512 * 512 }, (_, i) => {
      const [x, y] = [i % 512, Math.floor(i / 512)];
      return [((x % 64) * 255) / 63, ((y % 64) * 255) / 63, ((Math.floor(y / 64) * 8 + Math.floor(x / 64)) * 255) / 63];
    }), width: 512 };
    for (const c of [[0, 0, 0], [255, 255, 255], [200, 100, 40], [13, 77, 240]]) expect(near(draw(made([{ kind: 'lut', lut: 'l.png', amount: 1 }]), one(c), [square])[0], c, 2)).toBe(true);
  });
  test('a picture over the frame, however it lies', () => {
    const red: Points = { points: Array(4).fill([255, 0, 0]), width: 2 };
    const frame: Points = { points: Array(8).fill([0, 0, 200]), width: 4 };
    const over = (fit: 'cover' | 'contain' | 'fill', amount = 1) => draw(made([{ kind: 'picture', picture: 'p.png', fit, blend: 'over', amount }]), frame, [red]).map((p) => p[0]);
    expect(over('cover')).toEqual(Array(8).fill(255));
    expect(over('fill')).toEqual(Array(8).fill(255));
    // Two by two in the middle of four by two, and nothing at its sides.
    expect(over('contain')).toEqual([0, 255, 255, 0, 0, 255, 255, 0]);
    expect(near(over('cover', 0.5), Array(8).fill(128))).toBe(true);
  });
  test('a shader, with all that it is given', () => {
    const say = (what: string, more = '') => `uniform shader image;\n${more}half4 main(float2 at) { return half4(${what}, 1.0); }`;
    const frame: Points = { points: Array(8).fill([10, 20, 30]), width: 4 };
    const got = (text: string, now: Partial<Moment> = {}, step = shader(), pictures: Points[] = [], controls: Filter['controls'] = []) => draw(made([step], text, controls), frame, pictures, now);
    expect(near(got(say('half2(at / size), 0.0', 'uniform float2 size;\n'))[7], [3.5 / 4 * 255, 1.5 / 2 * 255, 0])).toBe(true);
    expect(near(got(say('half(time / 10.0), half(seed), 0.0', 'uniform float time;\nuniform float seed;\n'), { time: 3605, seed: 0.25 })[0], [128, 64, 0])).toBe(true);
    expect(near(got(say('half2(touch), 0.0', 'uniform float2 touch;\n'), { touch: [0.25, 0.5] })[0], [64, 128, 0])).toBe(true);
    expect(near(got(say('half2(touch + 1.0), 0.0', 'uniform float2 touch;\n'))[0], [0, 0, 0])).toBe(true);
    expect(near(got(say('half3(tint) * half(power)', 'uniform float3 tint;\nuniform float power;\n'), {}, shader({ values: { tint: [1, 0.5, 0], power: { control: 'p' } } }), [], [control('p')])[0], [128, 64, 0])).toBe(true);
    expect(near(got(say('half2(paperSize / 10.0), 0.0', 'uniform shader paper;\nuniform float2 paperSize;\n'), {}, shader({ images: { paper: 'p.png' } }), [{ points: Array(6).fill([1, 2, 3]), width: 2 }])[0], [51, 77, 0])).toBe(true);
    // A picture of its own is looked at in its own points, and goes on for ever.
    const paper: Points = { points: [[255, 0, 0], [0, 255, 0]], width: 2 };
    expect(got(say('paper.eval(at).rgb', 'uniform shader paper;\n'), {}, shader({ images: { paper: 'p.png' } }), [paper]).slice(0, 4).map((p) => p[0])).toEqual([255, 0, 255, 0]);
  });
  test('light as it is, for the shader that asks for it', () => {
    const half = 'uniform shader image;\nhalf4 main(float2 at) { half4 c = image.eval(at); return half4(c.rgb * 0.5, c.a); }';
    expect(near(draw(made([shader()], half), one([200, 200, 200]))[0], [100, 100, 100])).toBe(true);
    // Half the light of 200 is 146 on a screen, and not 100.
    expect(near(draw(made([shader({ linear: true })], half), one([200, 200, 200]))[0], [146, 146, 146])).toBe(true);
  });
});

test('steps run in order, and one that looks around sees what came before it', () => {
  const beside = 'uniform shader image;\nhalf4 main(float2 at) { return image.eval(at + float2(1.0, 0.0)); }';
  const invert: Step = { kind: 'matrix', matrix: [-1, 0, 0, 0, 1, 0, -1, 0, 0, 1, 0, 0, -1, 0, 1, 0, 0, 0, 1, 0], amount: 1 };
  const frame: Points = { points: [[10, 10, 10], [250, 250, 250]], width: 2 };
  expect(draw(made([invert, shader()], beside), frame).map((p) => p[0])).toEqual([5, 5]);
  const { program } = made([invert, shader(), invert], beside);
  expect(program!.stages.map((s) => s.around)).toEqual([false, true, false]);
});

test('more pictures than a card takes at once are drawn in two goes', () => {
  const four = 'uniform shader image;\nuniform shader a, b, c, d;\nhalf4 main(float2 at) { return image.eval(at) + a.eval(at) + b.eval(at) + c.eval(at) + d.eval(at); }';
  const step = shader({ images: { a: 'a.png', b: 'b.png', c: 'c.png', d: 'd.png' } });
  const { program } = made([step, step, step, step], four);
  expect(program!.stages.map((s) => s.around)).toEqual([false, false, false, true]);
  expect(program!.pictures).toEqual(['a.png', 'b.png', 'c.png', 'd.png']);
});

describe('a shader and its recipe have to agree', () => {
  const wrong = (step: Step, text: string) => made([step], text).wrong.map((w) => `${w.what} ${w.name}`);
  const asks = (more: string) => `uniform shader image;\n${more}half4 main(float2 at) { return image.eval(at); }`;
  test('on what one asks and the other gives', () => {
    expect(wrong(shader(), asks('uniform float amount;\n'))).toEqual(['asks amount']);
    expect(wrong(shader(), asks('uniform shader paper;\n'))).toEqual(['asks paper']);
    expect(wrong(shader({ values: { tint: [1, 1] } }), asks('uniform float3 tint;\n'))).toEqual(['count tint']);
    expect(wrong(shader({ values: { size: 1 } }), asks('uniform float size;\n'))).toContain('count size');
    // `paperSize` is the size of a picture only when there is such a picture.
    expect(wrong(shader(), asks('uniform float2 paperSize;\n'))).toEqual(['asks paperSize']);
  });
  test('and what is only too much is no reason to refuse it', () => {
    expect(made([shader({ values: { old: 1 }, images: { paper: 'p.png' } })], asks('')).program).not.toBeNull();
    // Names that every object has under it are only names here.
    expect(wrong(shader({ values: { toString: 1 } }), asks('uniform float valueOf;\nuniform float2 constructorSize;\n'))).toEqual(['asks valueOf', 'asks constructorSize', 'unused toString']);
  });
  test('and what the compiler says is passed on', () => {
    const { program } = made([shader()], 'uniform shader image;\nhalf4 main(float2 at) { return nothing; }');
    expect(() => makeLens(kit, program!, [])).toThrow(BadShader);
  });
});

test('where the numbers come from', () => {
  const now = moment(720, 1280, { time: 7201.5, seed: 0.2, controls: [0.7] });
  expect(numbersOf({ from: 'size' }, now, [])).toEqual([720, 1280]);
  expect(numbersOf({ from: 'time' }, now, [])).toEqual([1.5]);
  expect(numbersOf({ from: 'control', control: 0 }, now, [])).toEqual([0.7]);
  expect(numbersOf({ from: 'control', control: 3 }, now, [])).toEqual([0]);
  expect(laid('cover', { width: 100, height: 100 }, { width: 720, height: 1280 })).toEqual({ sx: 12.8, sy: 12.8, x: -280, y: 0 });
  expect(laid('contain', { width: 100, height: 100 }, { width: 720, height: 1280 })).toEqual({ sx: 7.2, sy: 7.2, x: 0, y: 280 });
});

test('the text for the phone says how many bytes a shader has, and not how many letters', () => {
  const { program } = made([shader()], '// é ção 🎞\nuniform shader image;\nhalf4 main(float2 at) { return image.eval(at); }');
  const lines = written(program!).split('\n');
  expect(lines[0]).toBe('zwo.lens 1 0 0');
  const said = Number(lines.find((l) => l.startsWith('sksl '))!.slice(5));
  expect(said).toBe(Buffer.byteLength(program!.stages[0].sksl));
  expect(written(program!).endsWith('\nend\n')).toBe(true);
});
