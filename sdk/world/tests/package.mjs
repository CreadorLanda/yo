/**
 * The package as whoever installs it has it: packed as for npm, put in an empty folder, and used from there. The types of a
 * small game are read with nothing skipped, its tests are run by Node, it is put together for a phone, and every word of it is
 * one that the oldest phones know.
 *
 *   node tests/package.mjs
 */
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { tooNew } from '../../games/tests/phones.mjs';
import { OLDEST } from '../build.mjs';

const here = path.join(import.meta.dirname, '..');
const run = (name, given, how = {}) => execFileSync(name, given, { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8', ...how });
const say = (words) => console.log(`ok  ${words}`);

const WORLD = {
  format: 'zwo.world',
  version: 1,
  name: 'Ilha',
  land: { side: 60, cells: 16 },
  starts: [{ at: [0, 0, 0] }, { at: [2, 0, 0] }],
  things: [
    { id: 'moeda', piece: 'coin', at: [0, 1, 5] },
    { id: 'meta', piece: 'gate.finish', at: [0, 0, 10] },
  ],
};
const GAME = `
import { open, type Person, type World } from '@zwosocial/world';
import ilha from './ilha.world.json';

const world: World = await open(ilha, { together: true });
let mine = 0;
world.on('take', 'moeda', (who: Person) => {
  mine++;
  if (who === world.me) who.say('Apanhei ' + mine);
});
world.on('finish', (who) => world.message(who.name + ' chegou'));
world.camera.follow({ far: 7 });
`;
const TEST = `
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { play } from '@zwosocial/world/testing';

test('the second one sees the coin of the first', async () => {
  const { phones: [yara, kiala], wait, close } = await play('src/main.ts', ['Yara', 'Kiala'], { network: { delay: 60 } });
  yara.go('moeda');
  await wait(2);
  assert.equal(yara.get('moedas'), 1);
  assert.equal(kiala.sees('Yara').get('moedas'), 1);
  assert.equal(kiala.get('moedas'), 0);
  // Each phone has its own copy of the script, with its own variables.
  assert.deepEqual(yara.said.map((s) => s.words), ['Apanhei 1']);
  assert.deepEqual(kiala.said.map((s) => s.words), ['Apanhei 1']);
  yara.go('meta');
  await wait(2);
  assert.ok(yara.read.includes('Yara chegou') && kiala.read.includes('Yara chegou'));
  close();
});
`;

const folder = mkdtempSync(path.join(tmpdir(), 'zwo-world-package-'));
try {
  const told = run('npm', ['pack', '--json', '--silent', '--pack-destination', folder], { cwd: here });
  const [{ filename, size, files }] = JSON.parse(told.slice(told.search(/^\[/m)));
  say(`packed: ${files.length} files, ${(size / 1024).toFixed(0)} KB`);
  const modules = path.join(folder, 'node_modules');
  mkdirSync(path.join(modules, '@zwosocial'), { recursive: true });
  run('tar', ['-xzf', path.join(folder, filename), '-C', folder]);
  cpSync(path.join(folder, 'package'), path.join(modules, '@zwosocial/world'), { recursive: true });
  for (const name of ['dist', 'package.json']) cpSync(path.join(here, '../games', name), path.join(modules, '@zwosocial/games', name), { recursive: true });
  for (const name of ['three', 'esbuild', '@esbuild', '@types', 'typescript']) symlinkSync(path.join(here, 'node_modules', name), path.join(modules, name));
  mkdirSync(path.join(folder, 'src'));
  writeFileSync(path.join(folder, 'package.json'), '{ "type": "module" }');
  writeFileSync(path.join(folder, 'src/ilha.world.json'), JSON.stringify(WORLD));
  writeFileSync(path.join(folder, 'src/main.ts'), GAME);
  writeFileSync(path.join(folder, 'main.test.ts'), TEST);
  writeFileSync(
    path.join(folder, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: { strict: true, noEmit: true, target: 'ES2022', module: 'ESNext', moduleResolution: 'bundler', lib: ['ES2022', 'DOM', 'DOM.Iterable'], types: ['node'], resolveJsonModule: true },
      include: ['src', '*.ts'],
    }),
  );
  // Every piece of code of the README, each one a file of its own that begins where the first one ended.
  const blocks = [...readFileSync(path.join(here, 'README.md'), 'utf8').matchAll(/```ts\n([\s\S]*?)```/g)].map((m) => m[1]);
  blocks.forEach((code, i) => {
    const begins = /^import /m.test(code) ? '' : "import { open } from '@zwosocial/world';\nconst world = await open({});\n";
    writeFileSync(path.join(folder, `src/readme${i}.ts`), begins + code);
  });
  run(process.execPath, [path.join(here, 'node_modules/typescript/bin/tsc'), '-p', folder], { cwd: folder, stdio: 'inherit' });
  say(`the types of the package, with nothing skipped, and ${blocks.length} pieces of code of the README`);
  run(process.execPath, ['--test', 'main.test.ts'], { cwd: folder, stdio: 'inherit' });
  say('its tests in Node, on two phones');

  const { outputFiles } = await build({
    entryPoints: [path.join(folder, 'src/main.ts')],
    bundle: true,
    minify: true,
    format: 'esm',
    supported: { 'top-level-await': true },
    banner: { js: '"use strict";(async()=>{' },
    footer: { js: '})();' },
    target: OLDEST,
    external: ['./alone.js'],
    write: false,
    logLevel: 'error',
  });
  const words = tooNew(outputFiles[0].text);
  if (words.length) throw new Error(`An old phone does not know: ${words.join(', ')}`);
  say(`put together for ${OLDEST.join(' and ')}: ${(outputFiles[0].contents.length / 1024).toFixed(0)} KB, and every word is one that they know`);

  const own = path.join(modules, '@zwosocial/world/dist');
  const pieces = JSON.parse(readFileSync(path.join(own, 'pieces.json'), 'utf8'));
  const { readWorld } = await import(path.join(own, 'format.js'));
  const inReadme = /```json\n([\s\S]*?)```/.exec(readFileSync(path.join(here, 'README.md'), 'utf8'))[1];
  const findings = [WORLD, inReadme].flatMap((world) => readWorld(world, pieces).findings);
  if (findings.length) throw new Error(JSON.stringify(findings));
  if (/\bfrom\s*["'](three|node:)/.test(readFileSync(path.join(own, 'format.js'), 'utf8'))) throw new Error('format.js asks for more than itself');
  say(`the world of the README read with nothing that draws, and ${Object.keys(pieces).length} pieces in the list`);
} finally {
  rmSync(folder, { recursive: true, force: true });
}
