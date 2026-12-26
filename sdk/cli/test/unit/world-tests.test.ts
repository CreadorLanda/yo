import { afterAll, expect, test } from 'bun:test';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { writeWorld } from '../../../world/src/format.ts';
import { DIST } from '../../src/places.ts';
import { filesOf, templates } from '../../src/templates.ts';
import { isOfWorld, runNodeTests } from '../../src/test/mods.ts';
import { lookAt } from '../../src/world/check.ts';
import { Doc } from '../../src/world/doc.ts';

const dir = mkdtempSync(path.join(tmpdir(), 'zwo-cli-world-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const write = (name: string, text: string) => {
  const file = path.join(dir, name);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
  return file;
};

test('a test says that it is of a world by what it imports', () => {
  expect(isOfWorld(write('tests/a.test.ts', "import { play } from '@zwosocial/world/testing';"))).toBe(true);
  expect(isOfWorld(write('tests/b.test.ts', "const { play } = await import('@zwosocial/world/testing');"))).toBe(true);
  expect(isOfWorld(write('tests/c.test.ts', "import { test } from 'zwo/test';\n// not from @zwosocial/world/testing"))).toBe(false);
});

// The kit goes along with the command, and three.js is the one of the project.
const built = existsSync(path.join(DIST, 'packages/world/dist/testing.js')) && existsSync(path.join(DIST, 'reporter.mjs'));
test.skipIf(!built)(
  'the tests of a world run with nothing installed but three.js, and say the line of what failed',
  async () => {
    mkdirSync(path.join(dir, 'node_modules'));
    symlinkSync(path.join(import.meta.dir, '../../../world/node_modules/three'), path.join(dir, 'node_modules/three'));
    write('src/ilha.world.json', JSON.stringify({ format: 'zwo.world', version: 1, land: { side: 60, cells: 16 }, starts: [{ at: [0, 0, 0], turn: 0 }], things: [{ id: 'm', piece: 'coin', at: [0, 1, 4] }] }));
    write('src/main.ts', "import { open } from '@zwosocial/world';\nimport ilha from './ilha.world.json';\nawait open(ilha, { together: true });\n");
    const file = write(
      'tests/ilha.test.ts',
      `import assert from 'node:assert/strict';
import { test } from 'node:test';
import { play } from '@zwosocial/world/testing';
test('takes it', async () => {
  const { phones: [yara, kiala], wait } = await play('src/main.ts', ['Yara', 'Kiala']);
  yara.go('m');
  await wait(2);
  assert.equal(kiala.sees('Yara').get('moedas'), 1);
});
test('is wrong', () => {
  assert.equal(1, 2);
});
`,
    );
    const results = await runNodeTests({ root: dir, files: [file], told: () => {} });
    expect(results.map((r) => [r.name, r.how, r.error?.spot?.line])).toEqual([
      ['takes it', 'passed', undefined],
      ['is wrong', 'failed', 11],
    ]);
  },
  60_000,
);

/** Each small game of the templates, made as `zwo new` makes it, passes the tests that go with it. */
for (const it of templates().filter((t) => t.engine === 'three' && t.name.startsWith('world')))
  test.skipIf(!built)(
    `the template ${it.name} is played from end to end`,
    async () => {
      const root = path.join(dir, it.name);
      for (const [at, from] of filesOf(it)) {
        mkdirSync(path.dirname(path.join(root, at)), { recursive: true });
        copyFileSync(from, path.join(root, at));
      }
      mkdirSync(path.join(root, 'node_modules'));
      symlinkSync(path.join(import.meta.dir, '../../../world/node_modules/three'), path.join(root, 'node_modules/three'));
      const files = readdirSync(path.join(root, 'tests')).map((f) => path.join(root, 'tests', f));
      expect(files).toHaveLength(1);
      const results = await runNodeTests({ root, files, told: () => {} });
      expect(results.length).toBeGreaterThan(0);
      expect(results.filter((r) => r.how !== 'passed').map((r) => [r.name, r.error?.message])).toEqual([]);
      if (!it.world) return;
      const file = path.join(root, it.world);
      expect(await lookAt(readFileSync(file, 'utf8'), it.world)).toEqual([]);
      // Whoever opens it in the editor and changes nothing leaves it as it is.
      const doc = new Doc(readFileSync(file, 'utf8'));
      expect(writeWorld(doc.world)).toBe(doc.disk);
      expect(existsSync(path.join(import.meta.dir, `../../studio/world/begins/${it.name}.webp`))).toBe(true);
    },
    120_000,
  );
