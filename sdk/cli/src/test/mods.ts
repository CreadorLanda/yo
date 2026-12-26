import * as esbuild from 'esbuild';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { linesAround } from '../build.ts';
import { DIST } from '../places.ts';
import type { Told } from './reporter.ts';
import type { Result } from './run.ts';

/**
 * The tests of a mod and of a world: `tests/*.test.ts` with `node:test` and the
 * phones of `@zwosocial/mod/testing` or `@zwosocial/world/testing`, which need no
 * browser. Node runs them. They are put together first, so that any Node will do
 * and nothing has to be installed.
 */

/** The one of the project when all that it needs is there too, and otherwise the one that came with this command. */
function testingOf(root: string): string {
  const own = path.join(root, 'node_modules/@zwosocial/mod/dist/testing.js');
  const whole = existsSync(own) && existsSync(path.join(root, 'node_modules/esbuild/package.json'));
  return whole ? own : path.join(DIST, 'packages/mod/dist/testing.js');
}

/** A test of a world plays it with no screen, and says so by what it asks for. */
export const isOfWorld = (file: string): boolean => /['"]@zwosocial\/world\/testing['"]/.test(readFileSync(file, 'utf8'));
function worldTestingOf(root: string): string {
  const own = path.join(root, 'node_modules/@zwosocial/world/dist/testing.js');
  return existsSync(own) ? own : path.join(DIST, 'packages/world/dist/testing.js');
}

export async function runNodeTests({
  root,
  files,
  only,
  told,
}: {
  root: string;
  files: readonly string[];
  only?: string;
  told: (r: Result) => void;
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
          {
            name: 'zwo-testing',
            setup(b) {
              b.onResolve({ filter: /^@zwosocial\/mod\/testing$/ }, () => ({ path: testing, external: true }));
              // It goes inside, so that three.js is the one of the project and what puts scripts together is the one of this command.
              b.onResolve({ filter: /^@zwosocial\/world\/testing$/ }, () => ({ path: worldTestingOf(root) }));
              b.onResolve({ filter: /^esbuild$/ }, () => ({ path: import.meta.resolve('esbuild'), external: true }));
            },
          },
        ],
      });
      results.push(...(await runFile(root, file, out, only, told)));
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return results;
}

function runFile(root: string, file: string, built: string, only: string | undefined, tell: (r: Result) => void): Promise<Result[]> {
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
      ...(pattern ? [`--test-name-pattern=/${pattern}/i`] : []),
      built,
    ],
    { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, NODE_OPTIONS: '' } },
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
      r.console = said
        .splice(0)
        .slice(-6)
        .map((text, n) => ({ n, level: 'log', text, times: 1, phones: [], who: '' }));
    }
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
