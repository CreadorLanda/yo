import { afterAll, expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DIST } from '../../src/places.ts';
import { isOfWorld, runNodeTests } from '../../src/test/mods.ts';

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
