import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { all, MOST } from '../build.mjs';
import { VERSION } from '../src/version';
import { tooNew } from './phones.mjs';

const files = (await all()) as unknown as Record<string, string>;
const { version } = JSON.parse(readFileSync(path.join(import.meta.dir, '../package.json'), 'utf8')) as { version: string };

test('what runs in the app is under 12 KB', () => {
  for (const name of ['index.js', 'zwo.js']) expect(Buffer.byteLength(files[name]), name).toBeLessThanOrEqual(MOST);
});

test('it says nothing that Chrome 83 and Safari 15.1 cannot read', () => {
  for (const [name, text] of Object.entries(files))
    expect(tooNew(text, { module: !name.startsWith('zwo') && name !== 'engine.js' }), name).toEqual([]);
  // The check sees what it is there for.
  expect(tooNew('a ??= 1; class B { static {} #c() {} }; /(?<=a)b/.test(a)').length).toBe(4);
});

// Not a word of the language, but tools that came later. Each of these would stop a game on a phone of 2020.
test('it uses no tool that those do not have', () => {
  const late = {
    replaceAll: 'Chrome 85',
    '\\.at\\(': 'Chrome 92, Safari 15.4',
    structuredClone: 'Chrome 98, Safari 15.4',
    'Object\\.hasOwn': 'Chrome 93, Safari 15.4',
    findLast: 'Chrome 97, Safari 15.4',
    WeakRef: 'Chrome 84',
    'Promise\\.any': 'Chrome 85',
    randomUUID: 'Chrome 92, Safari 15.4',
    'toSorted|toReversed|toSpliced': 'Chrome 110',
    'AbortSignal\\.timeout': 'Chrome 103',
  };
  for (const [name, text] of Object.entries(files))
    for (const [what, since] of Object.entries(late))
      expect(new RegExp(what).exec(text)?.[0], `${name}, only since ${since}`).toBeUndefined();
});

test('nothing in it asks for what a closed page does not give', () => {
  for (const [name, text] of Object.entries(files)) {
    expect(/\beval\(|new Function/.exec(text)?.[0], name).toBeUndefined();
    expect(/https?:\/\/(?!localhost)/.exec(text)?.[0], name).toBeUndefined();
  }
});

test('it says its own version', () => {
  expect(VERSION).toBe(version);
  expect(files['zwo.js']).toContain(`"${version}"`);
});

test('what a game reads keeps its name in the files that are built', async () => {
  const files = await all();
  for (const word of ['look', 'avatarUrl', 'players', 'isHost'])
    for (const text of [files['index.js'], files['zwo.js']]) expect(new RegExp(`\\b${word}\\b`).test(text), word).toBe(true);
  expect(/\blook\b/.test(files['engine.js'] ?? 'look')).toBe(true);
});
