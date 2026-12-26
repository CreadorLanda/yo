import * as esbuild from 'esbuild';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { linesAround } from '../build.ts';
import { DIST } from '../places.ts';
import type { Told } from './reporter.ts';
import { noTestIn, type Result } from './run.ts';

/**
 * The tests of Node: those of a mod, with the phones of `@zwosocial/mod/testing`, those of a world, with the ones of
 * `@zwosocial/world/testing`, and any other with `node:test`. They are put together first, so that any Node will do and
 * nothing has to be installed.
 */

/** The one of the project when all that it needs is there too, and otherwise the one that came with this command. */
function testingOf(root: string): string {
  const own = path.join(root, 'node_modules/@zwosocial/mod/dist/testing.js');
  const whole = existsSync(own) && existsSync(path.join(root, 'node_modules/esbuild/package.json'));
  return whole ? own : path.join(DIST, 'packages/mod/dist/testing.js');
}

const imports = (file: string, what: string) => new RegExp(`(?:from|import)\\s*\\(?\\s*['"]${what}['"]`).test(readFileSync(file, 'utf8'));
/** Which of the two plays a file, by what it imports: `zwo/test` is ours, and everything else is a test of Node. */
export const isOurs = (file: string): boolean => imports(file, 'zwo/test');

/**
 * The phones of a world stand on three.js, which is always the one of the project. When the project has the kit they are used
 * where they are. When only this command has it they go into the test, and find three.js from there.
 */
const worldOf = (root: string): esbuild.Plugin => ({
  name: 'zwo-world',
  setup(b) {
    b.onResolve({ filter: /^@zwosocial\/world\/testing$/ }, () => {
      const own = path.join(root, 'node_modules/@zwosocial/world/dist/testing.js');
      if (existsSync(own)) return { path: pathToFileURL(own).href, external: true };
      const carried = path.join(DIST, 'packages/world/dist/testing.js');
      return existsSync(carried) ? { path: carried } : { errors: [{ text: 'There is no @zwosocial/world here: npm install @zwosocial/world' }] };
    });
  },
});

/** Of what a test wrote, so many of the last lines are kept. */
const SAID_MOST = 40;

export async function runNodeTests({
  root,
  files,
  only,
  told,
  most,
}: {
  root: string;
  files: readonly string[];
  only?: string;
  told: (r: Result) => void;
  /** In milliseconds, how long one file may take. As long as it needs, when it is not said. */
  most?: number;
}): Promise<Result[]> {
  const dir = path.join(root, 'node_modules', '.zwo-test');
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const results: Result[] = [];
  const testing = pathToFileURL(testingOf(root)).href;
  try {
    for (const file of files) {
      const out = path.join(dir, `${path.basename(file).replace(/\W/g, '-')}.mjs`);
      await esbuild.build({
        ...{
          entryPoints: [file],
          outfile: out,
          absWorkingDir: root,
          bundle: true,
          platform: 'node',
          format: 'esm',
          target: 'node20',
          sourcemap: 'inline',
          logLevel: 'silent',
          packages: 'external',
        },
        plugins: [
          worldOf(root),
          { name: 'zwo-testing', setup: (b) => b.onResolve({ filter: /^@zwosocial\/mod\/testing$/ }, () => ({ path: testing, external: true })) },
        ],
      });
      const had = await runFile(root, file, out, only, told, most);
      // With "only" it may have others.
      if (!had.length && !only) {
        had.push(noTestIn(path.relative(root, file).replaceAll('\\', '/')));
        told(had[0]);
      }
      results.push(...had);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return results;
}

function runFile(root: string, file: string, built: string, only: string | undefined, tell: (r: Result) => void, most?: number): Promise<Result[]> {
  const results: Result[] = [];
  const where = path.relative(root, file).replaceAll('\\', '/');
  const node = process.versions.bun ? 'node' : process.execPath;
  const reporter = pathToFileURL(path.join(DIST, 'reporter.mjs')).href;
  const pattern = only && only.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const child = spawn(
    node,
    [
      '--test',
      '--enable-source-maps',
      `--test-reporter=${reporter}`,
      '--test-reporter-destination=stdout',
      ...(most ? [`--test-timeout=${most}`] : []),
      ...(pattern ? [`--test-name-pattern=/${pattern}/i`] : []),
      built,
    ],
    { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, NODE_OPTIONS: '', ZWO_ESBUILD: import.meta.resolve('esbuild') } },
  );
  let rest = '';
  const said: string[] = [];
  const hear = (line: string) => {
    let it: Told;
    try {
      it = JSON.parse(line) as Told;
    } catch {
      return void said.push(line);
    }
    if ('said' in it) return void said.push(it.said.trimEnd());
    // The file is a test too, for Node: it says nothing that its tests did not.
    if (it.name === built || it.name === path.basename(built) || path.resolve(root, it.name) === built) {
      if (it.how === 'passed' || results.some((r) => r.how === 'failed')) return;
    }
    const r: Result = { file: where, name: it.name === built ? where : it.name, how: it.how, ms: it.ms };
    if (it.how === 'failed') {
      const at = placeIn(it.stack ?? '', root);
      r.error = { message: (it.message ?? '').trim(), ...(at ? { spot: at } : {}) };
    }
    if (said.length) r.said = said.splice(0).filter(Boolean).slice(-SAID_MOST);
    results.push(r);
    tell(r);
  };
  child.stdout.setEncoding('utf8').on('data', (part: string) => {
    rest += part;
    for (let i = rest.indexOf('\n'); i >= 0; i = rest.indexOf('\n')) {
      const line = rest.slice(0, i).trim();
      rest = rest.slice(i + 1);
      if (line) hear(line);
    }
  });
  child.stderr.setEncoding('utf8').on('data', (part: string) => said.push(part.trimEnd()));
  return new Promise((done, fail) => {
    child.on('error', fail);
    child.on('exit', () => done(results));
  });
}

/** The first step of a stack that is in the project, which Node has already told by its own lines. */
function placeIn(stack: string, root: string): { file: string; line: number; column: number; around: { line: number; text: string }[] } | null {
  for (const line of stack.split('\n')) {
    const m = /\(?(?:file:\/\/)?((?:\/|[A-Za-z]:[\\/])[^()]+?):(\d+):(\d+)\)?$/.exec(line.trim());
    if (!m) continue;
    const full = path.normalize(decodeURIComponent(m[1]));
    const file = path.relative(root, full).replaceAll('\\', '/');
    if (file.startsWith('..') || file.includes('node_modules') || !existsSync(full)) continue;
    return { file, line: Number(m[2]), column: Number(m[3]), around: linesAround(readFileSync(full, 'utf8'), Number(m[2])) };
  }
  return null;
}
