import { describe, expect, test } from 'bun:test';

import { scan } from '../data/lens/sksl';

const main = (body: string, top = '') => `uniform shader image;\n${top}half4 main(float2 at) {\n${body}\n}`;
const wrongs = (sksl: string) => scan(sksl).wrong.map((w) => `${w.what} ${w.line}${w.name ? ` ${w.name}` : ''}`);
const samples = (body: string, top = '') => scan(main(body, top)).samples;

test('what a shader asks for, in the order it was written', () => {
  const seen = scan(`// uniform float not;
/* uniform float
   neither; */
uniform shader image;
uniform shader paper, grain;
layout(color) uniform half4 tint;
uniform float2 size; uniform mediump float amount, more;
half4 main(vec2 p) { return image.eval(p) * tint; }`);
  expect(seen.children).toEqual([{ name: 'image', line: 4 }, { name: 'paper', line: 5 }, { name: 'grain', line: 5 }]);
  expect(seen.uniforms).toEqual([{ name: 'tint', size: 4, line: 6 }, { name: 'size', size: 2, line: 7 }, { name: 'amount', size: 1, line: 7 }, { name: 'more', size: 1, line: 7 }]);
  expect(seen.wrong).toEqual([]);
});

describe('how many times it looks', () => {
  test('counts loops whole, one inside another, and what functions do', () => {
    expect(samples('return image.eval(at);')).toBe(1);
    expect(samples('half4 c = half4(0); for (int i = 0; i < 9; i++) c += image.eval(at + float(i)); return c;')).toBe(9);
    expect(samples('half4 c = half4(0); for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { c += image.eval(at + float2(x, y)); } return c;')).toBe(25);
    expect(samples('return soft(at) + soft(at + 1.0);', 'half4 soft(float2 p) { return image.eval(p) + image.eval(p + 1.0); }\n')).toBe(4);
    expect(samples('half4 c = half4(0); for (float a = 0.0; a < 1.0; a += 0.125) c += image.eval(at + a); return c;')).toBe(8);
    expect(samples('half4 c = half4(0); for (int i = 12; i > 0; i -= 3) c += image.eval(at); return c;')).toBe(4);
    expect(samples('half4 c = half4(0); for (int i = 0; i < N * 2; i++) c += image.eval(at); return c;', 'const int N = 5;\n')).toBe(10);
  });
  test('a thousand times a thousand is not hidden in functions that call each other', () => {
    const top = Array.from({ length: 6 }, (_, i) => `half4 f${i}(float2 p) { half4 c = half4(0); for (int i = 0; i < 10; i++) c += ${i ? `f${i - 1}(p)` : 'image.eval(p)'}; return c; }`).join('\n');
    expect(samples('return f5(at);', `${top}\n`)).toBe(1_000_000);
  });
  test('one that calls itself does not keep the count going', () => {
    expect(samples('return a(at);', 'half4 a(float2 p) { return b(p); }\nhalf4 b(float2 p) { return a(p) + image.eval(p); }\n')).toBe(1);
  });
  test('nor behind a name that is two things: the card would run the one that was not counted', () => {
    const N = 'const int N = 2;\n';
    expect(wrongs(main('const int N = 1000; float s = 0.0; for (int i = 0; i < N; i++) s = sin(s); return image.eval(at + s);', N))).toEqual(['twice 4 N']);
    expect(wrongs(main('const int A = 1, N = 1000; return image.eval(at);', N))).toEqual(['twice 4 N']);
    expect(wrongs(main('for (int N = 0; N < 9; N++) {} return image.eval(at);', N))).toContain('twice 4 N');
    expect(wrongs(main('return image.eval(at);', `${N}const int N = 1000;\n`))).toEqual(['twice 3 N']);
    expect(wrongs(main('return image.eval(at);', `${N}float f(int N) { return 1.0; }\n`))).toEqual(['twice 3 N']);
    // Two functions by one name, however they differ.
    const two = 'half4 f(float2 p) { half4 c = half4(0); for (int i = 0; i < 5000; i++) c += image.eval(p); return c; }\nfloat f(float x) { return x; }\n';
    expect(wrongs(main('return f(at);', two))).toEqual(['twice 3 f']);
  });
  test('and a name that is used is not one that is declared again', () => {
    expect(wrongs(main('float a = float(N) + 1.0; for (int i = 0; i < N; i++) a += 1.0; for (int i = 0; i < N * 2; i++) a -= 1.0; if (a > 1.0) return half4(N); else a = float(N); return image.eval(at + a * p.x);', 'const int N = 5;\nconst float x = 1.0;\nuniform float2 p;\n'))).toEqual([]);
  });
  test('work without looking is counted too', () => {
    const { cost } = scan(main('float v = 0.0; for (int i = 0; i < 1000; i++) v += sin(float(i)); return half4(half(v));'));
    expect(cost).toBeGreaterThan(5000);
    expect(scan(main('return image.eval(at);')).cost).toBeLessThan(20);
  });
});

test('whether it only looks at its own point, which costs nothing more to join to others', () => {
  const through = (body: string, top?: string) => scan(main(body, top)).through;
  expect(through('return image.eval(at) * 0.5;')).toBe(true);
  expect(through('half4 c = image.eval(at); at += 1.0; return c;')).toBe(false);
  expect(through('at.x += 1.0; return image.eval(at);')).toBe(false);
  expect(through('at.xy = at.yx; return image.eval(at);')).toBe(false);
  expect(through('return image.eval(at + 1.0);')).toBe(false);
  expect(through('return image.eval(at) + image.eval(at);')).toBe(false);
  expect(through('half4 c; for (int i = 0; i < 2; i++) { c += image.eval(at); } return c;')).toBe(false);
  expect(through('return look(at);', 'half4 look(float2 p) { return image.eval(p); }\n')).toBe(false);
  expect(through('move(at); return image.eval(at);', 'void move(inout float2 p) { p += 1.0; }\n')).toBe(false);
  expect(through('return half4(1.0);')).toBe(false);
});

describe('what a filter may not have', () => {
  test('a loop with no end that is known', () => {
    expect(wrongs(main('for (int i = 0; i < int(at.x); i++) {}\nreturn half4(1.0);'))).toEqual(['loop 3']);
    expect(wrongs(main('int i = 0;\nwhile (i < 3) { i++; }\nreturn half4(1.0);'))).toEqual(['loop 4']);
    expect(wrongs(main('int i = 0;\ndo { i++; } while (i < 3);\nreturn half4(1.0);'))).toEqual(['loop 4', 'loop 4']);
    expect(wrongs(main('for (int i = 0; i < 3; i += 0) {}\nreturn half4(1.0);'))).toEqual(['loop 3']);
    expect(wrongs(main('for (int i = 0; i < 1 / 0; i++) {}\nreturn half4(1.0);'))).toEqual(['loop 3']);
  });
  test('lines for a compiler, lists, and what is not a picture', () => {
    expect(wrongs(`#version 300 es\n${main('return image.eval(at);')}`)).toEqual(['directive 1']);
    expect(wrongs(main('return image.eval(at);', 'uniform float weights[9];\n'))).toEqual(['array 2 weights']);
    expect(wrongs(main('return image.eval(at);', 'uniform colorFilter tone;\nuniform float3x3 turn;\n'))).toEqual(['child 2 colorFilter', 'type 3 float3x3']);
  });
  test('nothing to begin with', () => {
    for (const text of ['', 'uniform shader image;', 'void main() {}', 'half4 main(float2 a, float2 b) { return half4(1); }', '}}}((', 'half4 main(']) expect(wrongs(text).some((w) => w.startsWith('main'))).toBe(true);
  });
});

test('whatever it is given, it answers, and soon', () => {
  const pieces = ['for', '(', ')', '{', '}', ';', 'int', 'i', '=', '0', '<', '9', 'image', '.', 'eval', 'uniform', 'shader', 'half4', 'main', 'float2', 'at', '/*', '//', '\n', ',', '[', '#'];
  let seed = 753;
  const next = () => (seed = (seed * 48271) % 2147483647);
  const from = performance.now();
  for (let i = 0; i < 3000; i++) scan(Array.from({ length: next() % 60 }, () => pieces[next() % pieces.length]).join(' '));
  scan(main(`return ${'('.repeat(4000)}1${')'.repeat(4000)};`));
  scan(main('for (int i = 0; i < 2; i++) '.repeat(1000) + ';'));
  expect(performance.now() - from).toBeLessThan(5000);
});
