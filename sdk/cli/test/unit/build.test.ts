import { afterAll, describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { builderOf } from '../../src/build.ts';
import { Fail } from '../../src/fail.ts';
import { treeHash, type Package } from '../../src/files.ts';
import { wordsOf } from '../../src/lang.ts';
import { openProject } from '../../src/project.ts';
import { hasOthers, putPackage } from '../../src/put.ts';
import { watchTree } from '../../src/watch.ts';

const w = wordsOf('en');
const made: string[] = [];
/** A folder with these files in it. */
function folder(files: Record<string, string>): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'zwo-cli-'));
  made.push(dir);
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    writeFileSync(path.join(dir, name), text);
  }
  return dir;
}
afterAll(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const MANIFEST = JSON.stringify({ format: 'zwo.game', version: 1, id: 'ao.exemplo.corrida', release: '1.0.0', name: 'Corrida' });
const PAGE = '<!doctype html><canvas></canvas><script src="main.js"></script>';
const project = (more: Record<string, string> = {}) =>
  folder({
    'zwo.config.json': '{ "build": { "entry": "src/main.ts", "public": "public", "out": "dist" } }',
    'public/zwo-game.json': MANIFEST,
    'public/index.html': PAGE,
    'src/main.ts': "import { more } from './more';\nconst n: number = more + 1;\ndocument.title = `${n}`;\n",
    'src/more.ts': 'export const more = 41;\n',
    ...more,
  });
const refused = (f: () => unknown): Fail => {
  try {
    f();
  } catch (e) {
    if (e instanceof Fail) return e;
    throw e;
  }
  throw new Error('it was taken');
};

describe('which project', () => {
  test('a folder with a manifest is a package as it is, and one with a config is built', () => {
    const plain = folder({ 'zwo-game.json': MANIFEST, 'index.html': PAGE });
    expect(openProject(plain, '/', w)).toMatchObject({ how: 'folder', out: plain });
    const dir = project();
    expect(openProject(dir, '/', w)).toMatchObject({ how: 'build', out: path.join(dir, 'dist'), manifest: path.join(dir, 'public/zwo-game.json') });
  });
  test('from inside it, the project around is found; asked for by name, only that folder is', () => {
    const dir = project();
    expect(openProject(undefined, path.join(dir, 'src'), w).root).toBe(dir);
    expect(refused(() => openProject('src', dir, w)).next).toBe('zwo new');
    expect(refused(() => openProject('scr', dir, w)).message).toContain('scr');
  });
  test('a config cannot lead outside the project, nor write over it', () => {
    const with_ = (config: object) => refused(() => openProject(project({ 'zwo.config.json': JSON.stringify(config) }), '/', w));
    expect(with_({ build: { entry: 'src/main.ts', out: '../elsewhere' } }).why).toBe(w.project.outside);
    expect(with_({ build: { entry: '/etc/passwd' } }).why).toBe(w.project.outside);
    expect(with_({ build: { entry: 'src/main.ts', out: '.' } }).why).toBe(w.project.outIsRoot);
    expect(with_({ build: { entry: 'src/mian.ts' } }).why).toContain('src/mian.ts');
    expect(with_({ run: 'godot', out: '..' }).why).toBe(w.project.outside);
  });
  test('a config that is not JSON says the line', () => {
    const f = refused(() => openProject(project({ 'zwo.config.json': '{\n  "build": {},\n}' }), '/', w));
    expect(f.message).toContain('line 2');
    expect(f.why).toBe(w.project.jsonWhy.comma);
  });
});

describe('building', () => {
  test('what is in public goes in as it is, and the program beside it', async () => {
    const builder = builderOf(openProject(project(), '/', w), { dev: true }, w);
    const { files, problems, manifest, kind, maps } = await builder.build();
    expect(problems).toEqual([]);
    expect([...files.keys()].sort()).toEqual(['index.html', 'main.js', 'zwo-game.json']);
    expect({ kind, name: manifest?.name }).toEqual({ kind: 'game', name: 'Corrida' });
    expect(Buffer.from(files.get('main.js')!.read()).toString()).toContain('41');
    expect(JSON.parse(maps.get('main.js')!).sources).toEqual(['../src/more.ts', '../src/main.ts']);
    await builder.close();
  });
  test('the same files make the same package, small when it is to be sent', async () => {
    const hashOf = async (dev: boolean) => {
      const builder = builderOf(openProject(project(), '/', w), { dev }, w);
      const { files } = await builder.build();
      await builder.close();
      return { hash: treeHash(files.values()), size: files.get('main.js')!.size, maps: files.has('main.js.map') };
    };
    const [one, two, dev] = [await hashOf(false), await hashOf(false), await hashOf(true)];
    expect(one).toEqual(two);
    expect(one.size).toBeLessThan(dev.size);
    expect(one.maps || dev.maps).toBe(false);
  });
  test('what does not compile says where, with the lines around it, and the next try is a new one', async () => {
    const dir = project({ 'src/more.ts': 'const a = 1;\nexport const more = ;\nconst b = 2;\n' });
    const builder = builderOf(openProject(dir, '/', w), { dev: true }, w);
    const [problem] = (await builder.build()).problems;
    expect(problem).toMatchObject({ level: 'error', file: 'src/more.ts', line: 2, column: 21 });
    expect(problem.around!.map((l) => l.line)).toEqual([1, 2, 3, 4]);
    writeFileSync(path.join(dir, 'src/more.ts'), 'export const more = 2;\n');
    expect((await builder.build()).problems).toEqual([]);
    await builder.close();
  });
  test('a program may wait at its top, and an old phone still takes it', async () => {
    const dir = project({
      'src/main.ts': "import { more } from './more';\nawait Promise.resolve();\ndocument.title = `${more}`;\nexport const left = 1;\n",
    });
    const builder = builderOf(openProject(dir, '/', w), {}, w);
    const { files, problems } = await builder.build();
    expect(problems).toEqual([]);
    const program = Buffer.from(files.get('main.js')!.read()).toString();
    // As a plain script, which is what refuses an `await` outside of a function.
    expect(() => new Function(program)).not.toThrow();
    const document = { title: '' };
    await new Function('document', `return ${program.replace('"use strict";', '')}`)(document);
    expect(document.title).toBe('41');
    await builder.close();
  });
  test('two files that would be one, and a manifest that cannot be read', async () => {
    const builder = builderOf(openProject(project({ 'public/main.js': '1', 'public/zwo-game.json': '{\n"id": 1,\n}' }), '/', w), { dev: true }, w);
    const { problems, manifest } = await builder.build();
    expect(manifest).toBeNull();
    expect(problems.map((p) => p.text)).toEqual([w.project.twice('main.js'), w.project.jsonWhy.comma]);
    expect(problems[1]).toMatchObject({ file: 'public/zwo-game.json', line: 2 });
    await builder.close();
  });
  test('what an engine exported gets the manifest that lies beside it', async () => {
    const dir = folder({
      'zwo.config.json': '{ "run": "make", "out": "build" }',
      'zwo-game.json': MANIFEST,
      'build/index.html': PAGE,
      'build/.DS_Store': 'x',
    });
    const { files } = await builderOf(openProject(dir, '/', w), {}, w).build();
    expect([...files.keys()]).toEqual(['index.html', 'zwo-game.json']);
  });
});

test('the tree hash goes by the bytes of the paths, and changes with any of them', () => {
  const file = (p: string, sha256 = 'a') => ({ path: p, size: 1, sha256 });
  const one = treeHash([file('b'), file('a/b'), file('a.b')]);
  expect(treeHash([file('a.b'), file('b'), file('a/b')])).toBe(one);
  expect(treeHash([file('a.b'), file('b'), file('a/c')])).not.toBe(one);
  expect(treeHash([file('a.b', 'b'), file('b'), file('a/b')])).not.toBe(one);
});

test('several saves close together are heard as one, also in a folder that is new', async () => {
  const dir = folder({ 'src/a.ts': '1' });
  let times = 0;
  const ear = watchTree(dir, { quiet: 40, skip: [path.join(dir, 'dist')], changed: () => times++ });
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  await wait(60);
  for (let i = 0; i < 5; i++) writeFileSync(path.join(dir, 'src/a.ts'), String(i));
  await wait(120);
  expect(times).toBe(1);
  mkdirSync(path.join(dir, 'src/deep/er'), { recursive: true });
  await wait(120);
  times = 0;
  writeFileSync(path.join(dir, 'src/deep/er/b.ts'), '1');
  await wait(120);
  expect(times).toBe(1);
  mkdirSync(path.join(dir, 'dist'));
  writeFileSync(path.join(dir, 'dist/main.js'), '1');
  await wait(120);
  expect(times).toBe(1);
  ear.close();
});

describe('a mod', () => {
  const mod = (main: string) =>
    folder({
      'zwo.config.json': '{ "build": { "entry": "src/main.tsx", "public": "public", "out": "dist" } }',
      'public/zwo-mod.json': JSON.stringify({
        format: 'zwo.mod',
        version: 1,
        id: 'ao.exemplo.recado',
        release: '1.0.0',
        name: 'Recado',
        script: { entry: 'main.js' },
      }),
      'src/main.tsx': main,
    });
  const modules = async (main: string) => {
    const builder = builderOf(openProject(mod(main), '/', w), {}, w);
    const { files } = await builder.build();
    await builder.close();
    const manifest = JSON.parse(Buffer.from(files.get('zwo-mod.json')!.read()).toString()) as { dependencies?: { module: string }[] };
    return { asked: manifest.dependencies?.map((d) => d.module), script: Buffer.from(files.get('main.js')!.read()).toString() };
  };

  test('says the modules that it uses, and not what the compiler asks for', async () => {
    const { asked, script } = await modules(
      "import { chat } from '@zwosocial/mod/chat';\nimport { Text } from '@zwosocial/mod/ui';\nchat.type(() => <Text>Olá</Text>);\n",
    );
    expect(asked).toEqual(['@zwosocial/mod/chat', '@zwosocial/mod/ui']);
    const bare = await modules(
      "/** @jsxRuntime classic */\nimport { createElement } from '@zwosocial/mod';\nimport { Text } from '@zwosocial/mod/ui';\nexport default createElement(Text, null, 'Olá');\n",
    );
    expect(bare.asked).toEqual(['@zwosocial/mod/ui']);
    // It is still asked for in the script, and the app has it.
    expect(script).toContain('@zwosocial/mod/jsx-runtime');
  });
});

describe('where a package is written', () => {
  const pack = (files: Record<string, string>) => new Map(Object.entries(files).map(([name, text]) => [name, { path: name, size: text.length, sha256: '', read: () => Buffer.from(text) }])) as unknown as Package;

  test('what was there and is not ours stays, and what we wrote the last time goes', () => {
    const to = folder({ 'mine.txt': 'keep' });
    expect(hasOthers(to)).toBe(true);
    putPackage(pack({ 'a.js': '1', 'pictures/b.png': '2' }), to);
    expect(hasOthers(to)).toBe(false);
    putPackage(pack({ 'a.js': '3' }), to);
    expect([readFileSync(path.join(to, 'a.js'), 'utf8'), existsSync(path.join(to, 'pictures/b.png')), readFileSync(path.join(to, 'mine.txt'), 'utf8')]).toEqual(['3', false, 'keep']);
  });

  test('the list of what was written comes with a project, and takes away nothing outside of it', () => {
    const far = folder({ 'precious.txt': 'keep', 'other.txt': 'keep' });
    const to = folder({ '.zwo-build': JSON.stringify([path.relative('/x', '/precious.txt'), `../${path.basename(far)}/precious.txt`, 'link/other.txt', path.join(far, 'other.txt')]) });
    symlinkSync(far, path.join(to, 'link'));
    putPackage(pack({ 'a.js': '1' }), to);
    expect([existsSync(path.join(far, 'precious.txt')), existsSync(path.join(far, 'other.txt'))]).toEqual([true, true]);
    expect(() => putPackage(pack({ 'link/new.js': '1' }), to)).toThrow('leads out');
  });

  test('nothing that somebody wrote may be where it is written', () => {
    for (const build of [
      { entry: 'src/main.ts', public: 'web/static', out: 'web' },
      { entry: 'src/main.ts', public: 'public', out: 'src' },
      { entry: 'src/main.ts', public: 'public', out: 'public/dist' },
    ]) {
      const root = folder({ 'zwo.config.json': JSON.stringify({ build }), 'src/main.ts': '', 'web/static/zwo-game.json': MANIFEST, 'public/zwo-game.json': MANIFEST });
      expect(() => openProject(root, '/', w)).toThrow(Fail);
    }
  });
});

test('a package that was never installed is one line, and not all of the kit', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'zwo-missing-'));
  mkdirSync(path.join(root, 'src'));
  mkdirSync(path.join(root, 'public'));
  writeFileSync(path.join(root, 'package.json'), '{ "dependencies": { "three": "^0.188.0" } }');
  writeFileSync(path.join(root, 'zwo.config.json'), '{ "build": { "entry": "src/main.ts", "public": "public", "out": "dist" } }');
  writeFileSync(path.join(root, 'public/zwo-game.json'), '{}');
  writeFileSync(path.join(root, 'src/main.ts'), `import { inflateSync } from 'three/addons/libs/fflate.module.js';\nimport { Scene } from 'three';\n${'x'.repeat(9000)};console.log(inflateSync, Scene);`);
  const builder = builderOf(openProject(root, '/', wordsOf('en')), { dev: true }, wordsOf('en'));
  try {
    const { problems } = await builder.build();
    expect(problems).toEqual([{ level: 'error', text: 'three is not installed. In this folder: npm install' }]);
  } finally {
    await builder.close();
    rmSync(root, { recursive: true, force: true });
  }
});
