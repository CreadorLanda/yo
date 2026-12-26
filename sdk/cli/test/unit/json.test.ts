import { describe, expect, test } from 'bun:test';
import { editJson, readJson } from '../../src/json.ts';

const wrong = (text: string) => (readJson(text) as { error: { line: number; column: number; what: string } }).error;

describe('where a JSON stops being one', () => {
  test('a comma too many is said where it is, and not where the reader gave up', () => {
    expect(wrong('{\n  "a": 1,\n  "b": [1, 2],\n}')).toEqual({ line: 3, column: 14, what: 'comma' });
    expect(wrong('[1, 2,]')).toMatchObject({ line: 1, column: 6, what: 'comma' });
  });
  test('a comma that is missing is said at the end of the line it belongs to', () => {
    expect(wrong('{\n  "a": 1\n  "b": 2\n}')).toEqual({ line: 2, column: 9, what: 'missing-comma' });
  });
  test('names with no quotes, and with the wrong ones', () => {
    expect(wrong('{ a: 1 }')).toMatchObject({ column: 3, what: 'quote' });
    expect(wrong("{ 'a': 1 }")).toMatchObject({ column: 3, what: 'quote' });
    expect(wrong('{ "a": yes }')).toMatchObject({ column: 8, what: 'quote' });
    expect(wrong('{ "a": "b\n}')).toMatchObject({ line: 1, column: 8, what: 'quote' });
  });
  test('comments, and a file that was cut', () => {
    expect(wrong('{\n  // what it is\n  "a": 1\n}')).toMatchObject({ line: 2, what: 'comment' });
    expect(wrong('{ "a": { "b": 1 }')).toMatchObject({ what: 'end' });
    expect(wrong('')).toMatchObject({ what: 'end' });
  });
  test('what is right is read, also with the mark that Windows puts in front', () => {
    expect(readJson('\uFEFF{ "a": [1, -2.5e3, true, null, "\\u00e7"] }')).toEqual({ value: { a: [1, -2500, true, null, 'ç'] } });
  });
});

describe('changing one field', () => {
  const text = '{\n  "id": "ao.a.b",   "line": [[1, 2],\n     [3, 4]],\n  "about": { "pt": "Olá", "en": "Hi" }\n}\n';
  test('leaves every other letter where it was', () => {
    expect(editJson(text, ['id'], 'ao.c.d')).toBe(text.replace('ao.a.b', 'ao.c.d'));
    expect(editJson(text, ['about', 'en'], 'Hello')).toBe(text.replace('"Hi"', '"Hello"'));
  });
  test('puts a new one after the last, on a line of its own where they have one', () => {
    expect(editJson(text, ['icon'], 'icon.png')).toBe(text.replace('"Hi" }', '"Hi" },\n  "icon": "icon.png"'));
    expect(editJson(text, ['about', 'fr'], 'Salut')).toBe(text.replace('"Hi" }', '"Hi", "fr": "Salut" }'));
    expect(editJson('{}', ['a', 'b'], [1, { c: 2 }])).toBe('{ "a": { "b": [1, { "c": 2 }] } }');
  });
  test('takes one out with its comma, wherever it stood', () => {
    expect(JSON.parse(editJson(text, ['id'], undefined))).not.toHaveProperty('id');
    expect(JSON.parse(editJson(text, ['about'], undefined))).toEqual({
      id: 'ao.a.b',
      line: [
        [1, 2],
        [3, 4],
      ],
    });
    expect(editJson(text, ['nothing'], undefined)).toBe(text);
    // What is long is written as a person would, a field on each line.
    const light = Object.fromEntries(['primary', 'background', 'surface', 'text', 'border'].map((k) => [k, '#5B3DF5']));
    const theme = '{\n  "theme": {\n    "tokens": {}\n  }\n}\n';
    expect(editJson(theme, ['theme', 'tokens'], { light })).toBe(`${JSON.stringify({ theme: { tokens: { light } } }, null, 2)}\n`);
  });
});
