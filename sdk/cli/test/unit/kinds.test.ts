import { afterAll, describe, expect, test } from 'bun:test';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { builderOf } from '../../src/build.ts';
import { wordsOf } from '../../src/lang.ts';
import { DIST } from '../../src/places.ts';
import { openProject } from '../../src/project.ts';
import { filesOf, templates } from '../../src/templates.ts';
import { runAll } from '../../src/test/all.ts';
import { isOurs } from '../../src/test/mods.ts';
import { testFiles } from '../../src/test/run.ts';

/** Every kind of project has tests, and none of them ends well without having run. */
const w = wordsOf('en');
const dir = mkdtempSync(path.join(tmpdir(), 'zwo-kinds-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
let n = 0;
function made(template: string): string {
  const root = path.join(dir, `${template}-${++n}`);
  for (const [at, from] of filesOf(templates().find((t) => t.name === template)!)) {
    mkdirSync(path.dirname(path.join(root, at)), { recursive: true });
    cpSync(from, path.join(root, at));
  }
  return root;
}
const write = (root: string, name: string, text: string) => {
  mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
  writeFileSync(path.join(root, name), text);
};
const run = async (root: string) => {
  const results = await runAll({ project: openProject(root, '/', w), files: testFiles(root, []), w, told: () => {}, table: () => Promise.reject(new Error('no browser here')) });
  return results.map((r) => [r.name, r.how, r.error?.message ?? null, r.error?.spot?.line ?? null] as const);
};
const built = existsSync(path.join(DIST, 'bench.mjs')) && existsSync(path.join(DIST, 'reporter.mjs'));

describe.skipIf(!built)('tests of every kind', () => {
  for (const name of ['theme', 'filter-lut', 'filter-shader', 'filter-frame'])
    test(`${name} comes with tests that pass, and none of them goes in the package`, async () => {
      const root = made(name);
      const results = await run(root);
      expect(results.length).toBeGreaterThan(1);
      expect(results.filter(([, how]) => how !== 'passed')).toEqual([]);
      const { files } = await builderOf(openProject(root, '/', w), {}, w).build();
      expect([...files.keys()].filter((f) => /^(tests|package\.json|README)/.test(f))).toEqual([]);
      expect(files.has('zwo-mod.json')).toBe(true);
    }, 60_000);

  test('a theme that cannot be read fails its tests, with the line', async () => {
    const root = made('theme');
    const file = path.join(root, 'resources/theme.yo.json');
    writeFileSync(file, readFileSync(file, 'utf8').replaceAll('"textMine": "#FFFFFF"', '"textMine": "#0B6B50"'));
    const [first] = await run(root);
    expect(first.slice(0, 2)).toEqual(['messages can be read, by day and by night', 'failed']);
    expect(first[3]).toBe(7);
  });

  test('a filter that does nothing fails its tests, and one that does not compile says where', async () => {
    const root = made('filter-shader');
    const shader = path.join(root, 'prism.sksl');
    const was = readFileSync(shader, 'utf8');
    writeFileSync(shader, was.replace(/half4 main\(float2 at\) \{/, 'half4 main(float2 at) {\n  if (at.x > -1.0) return image.eval(at);'));
    expect((await run(root)).map(([, how]) => how)).toEqual(['failed', 'failed']);
    writeFileSync(shader, was.replace('image.eval(', 'imagem.eval('));
    expect((await run(root))[0][2]).toMatch(/^prism\.sksl:\d+ /);
  }, 60_000);

  test('what is asked for and is not of this kind says what is', async () => {
    const root = made('theme');
    write(root, 'tests/theme.test.ts', "import { expect, test } from 'zwo/test';\ntest('a', async ({ play }) => { await play(2); });\ntest('b', async ({ filter }) => { await filter.draw(); });\n");
    expect((await run(root)).map((r) => r[2])).toEqual(['There is no "play" here. This is a theme: ask for "theme".', 'There is no "filter" here. This is a theme: ask for "theme".']);
  });

  test('a test of zwo/test in a mod runs, and one that must fail fails', async () => {
    const root = path.join(dir, 'mod');
    write(root, 'zwo-mod.json', '{ "kind": "mod" }');
    write(root, 'tests/a.test.ts', "import { expect, test } from 'zwo/test';\ntest('one is two', () => {\n  expect(1).toBe(2);\n  return;\n});\n");
    write(root, 'tests/b.test.ts', "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\ntest('one is one', () => { console.log('seen'); assert.equal(1, 1); });\n");
    write(root, 'tests/c.test.ts', 'const nothing = 1;\nexport { nothing };\n');
    expect(await run(root)).toEqual([
      ['one is one', 'passed', null, null],
      ['tests/c.test.ts', 'failed', "There is no test in this file. A test is: test('what has to be so', () => { … })", null],
      ['one is two', 'failed', 'Expected 1 to be 2', 3],
    ]);
    const results = await runAll({ project: openProject(root, '/', w), files: [path.join(root, 'tests/b.test.ts')], w, told: () => {}, table: () => Promise.reject(new Error()) });
    expect(results[0].said).toEqual(['seen']);
  });
});

test('a file goes to the runner that it imports', () => {
  const root = path.join(dir, 'which');
  write(root, 'a.ts', "import { test } from 'zwo/test';");
  write(root, 'b.ts', "import { play } from '@zwosocial/world/testing';\n// not from zwo/test");
  expect([isOurs(path.join(root, 'a.ts')), isOurs(path.join(root, 'b.ts'))]).toEqual([true, false]);
});

test('a folder called tests is only left out when there are tests in it', async () => {
  const root = path.join(dir, 'game');
  for (const [f, t] of [['zwo-game.json', '{}'], ['index.html', ''], ['tests/level.bin', 'x']]) write(root, f, t);
  const keys = async () => [...(await builderOf(openProject(root, '/', w), {}, w).build()).files.keys()];
  expect(await keys()).toEqual(['index.html', 'tests/level.bin', 'zwo-game.json']);
  write(root, 'tests/a.test.ts', '');
  expect(await keys()).toEqual(['index.html', 'zwo-game.json']);
});
