import { afterAll, expect, test } from 'bun:test';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PIECES } from '../../../world/src/pieces/index.ts';
import { wordsOf } from '../../src/lang.ts';
import { openProject, type Project } from '../../src/project.ts';
import { begins, newWorld, openInGame } from '../../src/studio/begins.ts';
import { hangsIn, modelsIn, readWorldFile, worldsIn, writeModel, writeWorldFile } from '../../src/studio/worlds.ts';
import sheet from '../../studio/world/pieces.json';

const made: string[] = [];
const temp = () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'zwo-worlds-'));
  made.push(dir);
  return dir;
};
afterAll(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const WORLD = '{ "format": "zwo.world", "version": 1, "name": "a" }\n';
function project(): Project {
  const root = temp();
  for (const dir of ['src/more', 'public', 'node_modules/x', 'dist']) mkdirSync(path.join(root, dir), { recursive: true });
  const files = {
    'zwo.config.json': '{ "build": { "entry": "src/main.ts", "public": "public", "out": "dist" } }',
    'public/zwo-game.json': '{}',
    'src/main.ts': '',
    'src/a.world.json': WORLD,
    'src/more/b.world.json': WORLD,
    'node_modules/x/c.world.json': WORLD,
    'dist/d.world.json': WORLD,
  };
  for (const [name, text] of Object.entries(files)) writeFileSync(path.join(root, name), text);
  return openProject(root, '/', wordsOf('en'));
}

test('the worlds of a project are those that its author wrote', () => {
  expect(worldsIn(project()).map((w) => w.file)).toEqual(['src/a.world.json', 'src/more/b.world.json']);
});

test('what somebody else wrote meanwhile is never written over', () => {
  const p = project();
  const full = path.join(p.root, 'src/a.world.json');
  const { hash } = readWorldFile(p, 'src/a.world.json')!;
  const mine = writeWorldFile(p, 'src/a.world.json', `${WORLD} `, hash)!;
  expect(mine.text).toBeUndefined();
  expect(readFileSync(full, 'utf8')).toBe(`${WORLD} `);
  writeFileSync(full, `${WORLD}\n\n`);
  expect(writeWorldFile(p, 'src/a.world.json', WORLD, mine.hash)!.text).toBe(`${WORLD}\n\n`);
  expect(readFileSync(full, 'utf8')).toBe(`${WORLD}\n\n`);
  expect(readdirSync(path.join(p.root, 'src')).filter((f) => f.endsWith('~'))).toEqual([]);
});

test('a new world has a name of its own, and the game opens it when its author says so', () => {
  const p = project();
  writeFileSync(path.join(p.root, 'src/main.ts'), "import { open } from '@zwosocial/world';\nimport a from './a.world.json';\nawait open(a);\n");
  const text = '{ "format": "zwo.world", "version": 1, "name": "x" }';
  expect(newWorld(p, { name: 'Praia da "Ilha"', text })).toEqual({ file: 'src/praia-da-ilha.world.json' });
  expect(JSON.parse(readFileSync(path.join(p.root, 'src/praia-da-ilha.world.json'), 'utf8')).name).toBe('Praia da "Ilha"');
  expect(newWorld(p, { name: 'Praia da ilha', text })).toEqual({ file: 'src/praia-da-ilha-2.world.json' });
  const made = newWorld(p, { name: 'Percurso', from: 'world-course' });
  expect(readWorldFile(p, made.file)!.text).toContain('"wins": { "who": "first" }');
  for (const given of [{ name: 'x' }, { name: 'x', text: 'no' }, { name: 'x', from: 'canvas' }, { name: 'x', from: '../../etc' }]) expect(() => newWorld(p, given)).toThrow();
  expect(openInGame(p, made.file)).toBe(true);
  expect(readFileSync(path.join(p.root, 'src/main.ts'), 'utf8')).toContain("import a from './percurso.world.json';");
  expect(openInGame(p, 'src/none.world.json')).toBe(false);
  // Two worlds in the script are for its author to choose from.
  writeFileSync(path.join(p.root, 'src/main.ts'), "import a from './a.world.json';\nimport b from './more/b.world.json';\n");
  expect(openInGame(p, made.file)).toBe(false);
});

test('no name and no link leads out of the project', () => {
  const p = project();
  const out = path.join(temp(), 'x.world.json');
  writeFileSync(out, WORLD);
  symlinkSync(out, path.join(p.root, 'src/link.world.json'));
  for (const name of [out, path.relative(p.root, out), 'src/link.world.json', 'src/main.ts', 'src/none.world.json', 7, null]) {
    expect(readWorldFile(p, name)).toBeNull();
    expect(writeWorldFile(p, name, 'x', '')).toBeNull();
  }
  expect(readFileSync(out, 'utf8')).toBe(WORLD);
});

test('a model goes beside the page, and only when it is one', () => {
  const p = project();
  const glb = Buffer.from('glTF and the rest').toString('base64');
  expect(writeModel(p, 'casa.glb', glb)).toBe(true);
  expect(existsSync(path.join(p.root, 'public/casa.glb'))).toBe(true);
  for (const [name, data] of [['../casa.glb', glb], ['Casa.glb', glb], ['casa.html', glb], ['b.glb', Buffer.from('<html>').toString('base64')]]) expect(writeModel(p, name, data)).toBe(false);
  expect(modelsIn(['casa.glb', 'index.html', 'img/x.glb'])).toEqual(['my.casa']);
});

test('hands are found in whichever script asks for them', () => {
  const p = project();
  expect(hangsIn(p)).toBe(false);
  writeFileSync(path.join(p.root, 'src/more/run.ts'), 'open(file, { together: true, hands: true });');
  expect(hangsIn(p)).toBe(true);
});

test('every piece of the kit has its picture on the shelf', () => {
  // Drawn by `node studio/world/pieces.mjs`, after a piece is added.
  expect(Object.keys(PIECES).filter((id) => !(sheet.pieces as string[]).includes(id))).toEqual([]);
});

const ZWO = path.join(import.meta.dir, '../../src/main.ts');
const zwo = (cwd: string, ...args: string[]) => {
  const { stdout, stderr, status } = spawnSync('bun', [ZWO, 'new', ...args, '--no-open', '--no-install', '--json'], { cwd, encoding: 'utf8', env: { ...process.env, ZWO_HOME: path.join(cwd, 'home') } });
  return { status, said: JSON.parse(stdout || stderr) as Record<string, unknown> };
};
test('a name alone makes a world with that name, and a slip in the name of a template does not', () => {
  const dir = temp();
  expect(zwo(dir, 'minha-ilha').said).toMatchObject({ ok: true, template: 'world', name: 'Minha ilha', folder: path.join(dir, 'minha-ilha') });
  expect(zwo(dir, 'Ilha do Mussulo').said).toMatchObject({ template: 'world', name: 'Ilha do Mussulo', folder: path.join(dir, 'ilha-do-mussulo') });
  expect(zwo(dir, 'three', 'corrida').said).toMatchObject({ template: 'three' });
  const slip = zwo(dir, 'wrld');
  expect(slip.status).not.toBe(0);
  expect(existsSync(path.join(dir, 'wrld'))).toBe(false);
});
