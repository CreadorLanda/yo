import { afterAll, expect, test } from 'bun:test';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { bringOurs } from '../../src/settle.ts';
import { filesOf, templates } from '../../src/templates.ts';
import { lookAtTypes } from '../../src/types-check.ts';

/** A name written wrong is said with its line, and what we give to begin with has nothing to say. */
const dir = mkdtempSync(path.join(tmpdir(), 'zwo-types-test-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const typescript = path.join(import.meta.dir, '../../node_modules/typescript');
function made(template: string, typed = true): string {
  const root = path.join(dir, `${template}-${typed}`);
  for (const [at, from] of filesOf(templates().find((t) => t.name === template)!)) {
    mkdirSync(path.dirname(path.join(root, at)), { recursive: true });
    cpSync(from, path.join(root, at));
  }
  bringOurs(root);
  if (typed) symlinkSync(typescript, path.join(root, 'node_modules/typescript'));
  return root;
}

test.skipIf(!existsSync(typescript))('types that do not match are said where they are', async () => {
  const root = made('mod-command');
  expect(await lookAtTypes({ root, how: 'build' })).toEqual([]);
  const file = path.join(root, 'src/main.tsx');
  const text = readFileSync(file, 'utf8').trimEnd();
  writeFileSync(file, `${text}\nconst many: number = 'three';\nvoid many;\n`);
  const [found, ...more] = await lookAtTypes({ root, how: 'build' });
  expect(more).toEqual([]);
  expect([found.level, found.path, found.line]).toEqual(['warning', 'src/main.tsx', text.split('\n').length + 1]);
  expect(found.message.en).toContain("'string' is not assignable to type 'number'");
}, 60_000);

test('a project with no TypeScript in it has nothing to say', async () => {
  expect(await lookAtTypes({ root: made('mod-command', false), how: 'build' })).toEqual([]);
  expect(await lookAtTypes({ root: dir, how: 'folder' })).toEqual([]);
});
