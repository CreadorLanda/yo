import { afterAll, expect, test } from 'bun:test';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

/** What makes the package runs before it is looked at, and what goes wrong is said in the words of whoever wrote it. */
const dir = mkdtempSync(path.join(tmpdir(), 'zwo-run-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const zwo = (root: string, ...args: string[]) => {
  const { stdout, stderr, status } = spawnSync('bun', [path.join(import.meta.dir, '../../src/main.ts'), ...args], { cwd: root, encoding: 'utf8', env: { ...process.env, NO_COLOR: '1', ZWO_HOME: path.join(dir, 'home'), ZWO_LANG: 'en', LANG: 'en_US.UTF-8' } });
  return { status, said: stdout + stderr, answer: () => JSON.parse(stdout) as { ok: boolean; error?: { id: string; what: string; why?: string } } };
};
let n = 0;
const project = (config: object, make = '') => {
  const root = path.join(dir, `p${++n}`);
  mkdirSync(path.join(root, 'web'), { recursive: true });
  writeFileSync(path.join(root, 'zwo.config.json'), JSON.stringify(config));
  writeFileSync(path.join(root, 'web/zwo-game.json'), '{ "format": "zwo.game" }');
  writeFileSync(path.join(root, 'make.mjs'), make);
  return root;
};

test('the command runs each time, and its package is the one that is looked at', () => {
  const root = project({ run: 'node make.mjs', out: 'out', public: 'web' }, "import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';\nmkdirSync('out', { recursive: true });\nwriteFileSync('out/index.html', '<p>x</p>');\nappendFileSync('times', '.');\n");
  expect(zwo(root, 'check', '--json').answer().error).toBeUndefined();
  zwo(root, 'check', '--json');
  expect(readFileSync(path.join(root, 'times'), 'utf8')).toBe('..');
  zwo(root, 'check', '--no-run', '--json');
  expect(readFileSync(path.join(root, 'times'), 'utf8')).toBe('..');
  zwo(root, 'build', '--json');
  expect(existsSync(path.join(root, 'out/index.html'))).toBe(true);
  expect(readFileSync(path.join(root, 'times'), 'utf8')).toBe('...');
}, 60_000);

test('when it fails, what it said is there, and so is the command', () => {
  const root = project({ run: 'node make.mjs', out: 'out' }, "console.error('no texture called wood');\nprocess.exit(3);\n");
  const { status, said } = zwo(root, 'check');
  expect(status).not.toBe(0);
  expect(said).toContain('no texture called wood');
  expect(said).toContain('"node make.mjs"');
  const none = project({ run: 'node make.mjs', out: 'out' }, '');
  expect(zwo(none, 'check', '--json').answer().error).toMatchObject({ id: 'build.none', what: '"node make.mjs" ended well, and left nothing in "out".' });
});

test('a config that does not say how is answered with what it has, and not with a word that nobody wrote', () => {
  const { error } = zwo(project({ public: 'web', out: 'web' }), 'check', '--json').answer();
  expect(error!.what).toBe('zwo.config.json has "public" and "out", and does not say how the package is made.');
  expect(error!.why).toContain('"run"');
});
