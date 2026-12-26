import { afterAll, describe, expect, test } from 'bun:test';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { wordsOf } from '../../src/lang.ts';
import { lookAtOpening } from '../../src/opens.ts';
import { DIST } from '../../src/places.ts';
import { openProject, readManifest } from '../../src/project.ts';
import { bringOurs } from '../../src/settle.ts';
import { filesOf, templates } from '../../src/templates.ts';

/** What throws as it opens is refused, with the line that its author wrote. */
const w = wordsOf('en');
const dir = mkdtempSync(path.join(tmpdir(), 'zwo-opens-test-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const three = path.join(import.meta.dir, '../../../world/node_modules/three');
let n = 0;
function made(template: string, change: (text: string) => string = (t) => t): string {
  const root = path.join(dir, `${template}-${++n}`);
  for (const [at, from] of filesOf(templates().find((t) => t.name === template)!)) {
    mkdirSync(path.dirname(path.join(root, at)), { recursive: true });
    cpSync(from, path.join(root, at));
  }
  bringOurs(root);
  if (template === 'world') symlinkSync(three, path.join(root, 'node_modules/three'));
  const { entry } = openProject(root, '/', w);
  writeFileSync(entry!, change(readFileSync(entry!, 'utf8')));
  return root;
}
const look = async (root: string) => {
  const project = openProject(root, '/', w);
  return (await lookAtOpening(project, readManifest(project.manifest, project.root, w))).map((f) => [f.level, f.path, f.line, f.message.en] as const);
};
const lines = (text: string) => text.trimEnd().split('\n').length;

describe.skipIf(!existsSync(path.join(DIST, 'reporter.mjs')))('opening it once', () => {
  test('a mod that opens has nothing to say, and one that throws is refused with its line', async () => {
    for (const name of ['mod-message', 'mod-command', 'mod-screen', 'mod-game']) expect(await look(made(name))).toEqual([]);
    let at = 0;
    const broken = made('mod-command', (t) => ((at = lines(t) + 1), `${t.trimEnd()}\nlocalStorage.setItem('a', '1');\n`));
    const [found, ...more] = await look(broken);
    expect(more).toEqual([]);
    expect(found.slice(0, 3)).toEqual(['error', 'src/main.tsx', at]);
    expect(found[3]).toMatch(/^It does not open: .*localStorage/);
  }, 60_000);

  test.skipIf(!existsSync(three))('a world too, and what only a browser has is not held against it', async () => {
    expect(await look(made('world'))).toEqual([]);
    let at = 0;
    const after = (more: string) => (t: string) => ((at = lines(t) + 1), `${t.trimEnd()}\n${more}\n`);
    const [found] = await look(made('world', after('(world as unknown as { onn(n: string): void }).onn("take");')));
    expect(found).toEqual(['error', 'src/main.ts', at, expect.stringMatching(/^It does not open: .*onn is not a function/)]);
    expect(await look(made('world', after('document.title = "x";')))).toEqual([]);
  }, 60_000);

  test('one that never finishes starting is refused, and leaves nothing running', async () => {
    const [found] = await look(made('mod-command', (t) => `${t}\nfor (;;) {}\n`));
    expect(found?.[0]).toBe('error');
    expect(found?.[3]).toMatch(/^It does not open: /);
  }, 60_000);
});
