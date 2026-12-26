import { afterAll, expect, test } from 'bun:test';
import path from 'node:path';
import { Checker } from '../../src/check.ts';
import { packed, readFolder, withoutAside, type Package } from '../../src/files.ts';
import { templates } from '../../src/templates.ts';

/** What the check says of a filter that only a graphics card can know. It wants `bun run build` first, for Skia. */
const checker = new Checker();
afterAll(() => checker.close());

const folderOf = (name: string) => templates().find((t) => t.name === name)!.folder;
async function filter(name: string, change: Record<string, (was: string) => string> = {}): Promise<Package> {
  const files = withoutAside(await readFolder(folderOf(name)));
  files.delete('template.json');
  files.delete('_gitignore');
  const put = (at: string, text: string) => files.set(at, packed(at, new TextEncoder().encode(text)));
  const text = (at: string) => new TextDecoder().decode(files.get(at)!.read());
  put('zwo-mod.json', text('zwo-mod.json').replace('{{id}}', 'ao.exemplo.filtro').replace('{{name}}', 'Filtro'));
  for (const [at, how] of Object.entries(change)) put(at, how(text(at)));
  return files;
}
const said = async (files: Package) => (await checker.check('filter', files)).findings.map((f) => `${f.level} ${f.rule} ${path.basename(f.path)}:${f.line}`);

test('the three that begin a filter have nothing to be told', async () => {
  for (const name of ['filter-lut', 'filter-shader', 'filter-frame']) expect([name, await said(await filter(name))]).toEqual([name, []]);
});

test('a shader that does not compile is said with its line', async () => {
  const files = await filter('filter-shader', { 'prism.sksl': (s) => s.replace('light /= all;', 'light /= al;') });
  const line = new TextDecoder().decode(files.get('prism.sksl')!.read()).split('\n').findIndex((l) => l.includes('light /= al;')) + 1;
  expect(await said(files)).toEqual([`error filter.shader prism.sksl:${line}`]);
});

test('a shader and its recipe that do not agree', async () => {
  expect((await said(await filter('filter-shader', { 'filter.json': (s) => s.replace(', "reach": "$reach"', '') })))[0]).toStartWith('error filter.shader prism.sksl:');
});

test('what the server says already is not said twice', async () => {
  expect(await said(await filter('filter-shader', { 'filter.json': (s) => s.replace('$strength', '$force') }))).toEqual(['error filter.shape filter.json:5']);
});
