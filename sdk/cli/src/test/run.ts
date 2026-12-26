import * as esbuild from 'esbuild';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { format } from 'node:util';
import type { FilterBench, Given, ThemeBench } from '../../test.d.ts';
import { kindOf, MOD_FILE, readManifest, type Project } from '../project.ts';
import type { Words } from '../lang.ts';
import { readMap, trace } from '../maps.ts';
import { DIST } from '../places.ts';
import { NoChrome } from '../chrome/browser.ts';
import type { LineSaid } from '../play/driver.ts';
import { NotBuilt, Play, Player } from '../play/play.ts';
import { scratch } from '../scratch.ts';
import type { Spot } from '../types.ts';
import type { Written } from './index.ts';

/** A test takes this long at most, unless it says otherwise. */
const MINUTE = 60_000;

export type Result = {
  file: string;
  name: string;
  how: 'passed' | 'failed' | 'skipped';
  ms: number;
  error?: { message: string; spot?: Spot };
  /** All the phones at that moment. */
  picture?: string;
  /** What broke in the game, and the last things it wrote. */
  console?: (LineSaid & { who: string })[];
  /** What the test itself wrote with console.log. */
  said?: string[];
};

/** Every test of the project, or the ones that were named. */
export function testFiles(root: string, asked: readonly string[]): string[] {
  const all: string[] = [];
  const look = (dir: string) => {
    for (const it of readdirSync(dir, { withFileTypes: true })) {
      if (it.name === 'node_modules' || it.name.startsWith('.')) continue;
      const full = path.join(dir, it.name);
      if (it.isDirectory()) look(full);
      else if (/\.test\.[cm]?[jt]sx?$/.test(it.name)) all.push(full);
    }
  };
  look(root);
  const named = asked.map((a) => path.resolve(root, a));
  return all
    .sort()
    .filter(
      (f) => !asked.length || named.some((n) => f === n || f.startsWith(n + path.sep)) || asked.some((a) => path.relative(root, f).includes(a)),
    );
}

/**
 * Reads one file of tests. It is put together first, so that it may use the code
 * of the game; what comes from npm stays outside and is found in the project.
 */
async function load(file: string, root: string): Promise<{ all: Written[]; spot: (stack: string) => Spot | undefined; leave: () => void }> {
  const api = pathToFileURL(path.join(DIST, 'test.mjs')).href;
  const dir = path.join(root, 'node_modules', '.zwo-test');
  mkdirSync(dir, { recursive: true });
  const out = path.join(dir, `${path.basename(file).replace(/\W/g, '-')}-${Date.now()}.mjs`);
  const { outputFiles } = await esbuild.build({
    entryPoints: [file],
    absWorkingDir: root,
    bundle: true,
    write: false,
    platform: 'node',
    format: 'esm',
    target: 'node20',
    sourcemap: 'external',
    outfile: out,
    logLevel: 'silent',
    packages: 'external',
    plugins: [{ name: 'zwo-test', setup: (b) => b.onResolve({ filter: /^zwo\/test$/ }, () => ({ path: api, external: true })) }],
  });
  const map = readMap(outputFiles.find((f) => f.path.endsWith('.map'))!.text);
  writeFileSync(out, outputFiles.find((f) => f.path.endsWith('.mjs'))!.contents);
  const { written } = (await import(api)) as { written: Written[] };
  written.length = 0;
  await import(pathToFileURL(out).href);
  return {
    all: written.splice(0),
    // The first step of a stack that is in the file of the test, or in what it uses.
    spot: (stack) => {
      for (const line of stack.split('\n')) {
        const at = line.includes(path.basename(out)) && /:(\d+):(\d+)\)?\s*$/.exec(line);
        const spot = at && map ? trace(map, Number(at[1]), Number(at[2])) : null;
        if (spot) return { ...spot, file: path.relative(root, path.resolve(dir, spot.file)).replaceAll('\\', '/') };
      }
    },
    leave: () => rmSync(out, { force: true }),
  };
}

/** A player that can also be compared with what was kept of it. */
class TestPlayer extends Player {
  constructor(
    play: Play,
    id: number,
    name: string,
    private readonly pictures: { root: string; folder: string; update: boolean },
  ) {
    super(play, id, name);
    this.table = play;
  }
  private readonly table: Play;
  async looksLike(name: string, { off = 0.01 }: { off?: number } = {}): Promise<void> {
    const { root, folder, update } = this.pictures;
    const file = pictureOf(folder, name);
    const now = await this.shot();
    if (keeps(file, update, now)) return;
    const { part, picture } = await this.table.page.differs(readFileSync(file).toString('base64'), now.toString('base64'));
    if (part <= off) return;
    const seen = path.join(scratch(root, 'pictures'), path.basename(file));
    mkdirSync(path.dirname(seen), { recursive: true });
    writeFileSync(seen, now);
    if (picture) writeFileSync(seen.replace(/\.png$/, '-where.png'), Buffer.from(picture, 'base64'));
    throw tooFar(root, file, part, off, seen);
  }
}

export type Running = {
  project: Project;
  /** The phones, for the tests that ask for them. It opens a browser, so it is only asked for by the first one that does. */
  table: () => Promise<Play>;
  files: readonly string[];
  only?: string;
  update?: boolean;
  w: Words;
  told: (r: Result) => void;
  begins?: (file: string, name: string) => void;
};

/** What is in `studio/bench.ts`, which stands on the code of the app and is typed with it. */
type Keep = (name: string, png: Uint8Array, off: number, differs: (was: Uint8Array) => number) => void;
type Read = (name: string) => Uint8Array | null;
const readerOf =
  (folder: string): Read =>
  (name) => {
    const full = path.join(folder, name);
    return existsSync(full) ? new Uint8Array(readFileSync(full)) : null;
  };
let skia: Promise<unknown> | null = null;
/** Skia for Node, which the check has too. */
const openSkia = (folder: string): Promise<unknown> => (skia ??= (createRequire(import.meta.url)(path.join(folder, 'canvaskit.cjs')) as (how: object) => Promise<unknown>)({ locateFile: (file: string) => path.join(folder, file) }));
type Bench = {
  filterBench(of: { file: string; read: Read; sample: Read; skia: () => Promise<unknown>; keep: Keep }): FilterBench;
  themeBench(of: { file: string; name: string; read: Read }): ThemeBench;
};

/** What there is in a test of this project. What there is not says what is there instead. */
async function givenIn({ project, w, update = false }: Running, play: Given['play']): Promise<Given> {
  const kind = kindOf(project.manifest, path.basename(project.manifest) === MOD_FILE ? readManifest(project.manifest, project.root, w) : null);
  const read = readerOf(path.dirname(project.manifest));
  const lens = path.join(DIST, 'studio/lens');
  const given = { wait: (ms: number) => new Promise<void>((r) => setTimeout(r, ms)) } as Given;
  const has = (name: 'play' | 'filter' | 'theme', it: () => unknown) => Object.defineProperty(given, name, { get: it, enumerable: true, configurable: true });
  const not = (name: string) => () => {
    const instead = {
      game: 'This is a game: ask for "play".',
      filter: 'This is a filter: ask for "filter".',
      theme: 'This is a theme: ask for "theme".',
      mod: "This is a mod: its phones are in '@zwosocial/mod/testing', as in: const { phones: [yara, kiala], settle } = await group('src/main.tsx', ['Yara', 'Kiala'])",
    }[kind];
    throw new Error(`There is no "${name}" here. ${instead}`);
  };
  for (const name of ['play', 'filter', 'theme'] as const) has(name, not(name));
  if (kind === 'game') has('play', () => play);
  if (kind === 'filter' || kind === 'theme') {
    const { filterBench, themeBench } = (await import(pathToFileURL(path.join(DIST, 'bench.mjs')).href)) as Bench;
    const manifest = readManifest(project.manifest, project.root, w);
    const file = String(manifest[kind] ?? '');
    const folder = path.join(project.root, 'tests', 'pictures');
    const keep = (name: string, png: Uint8Array, off: number, differs: (was: Uint8Array) => number) => {
      const at = pictureOf(folder, name);
      if (keeps(at, update, png)) return;
      const part = differs(readFileSync(at));
      if (part <= off) return;
      const seen = path.join(scratch(project.root, 'pictures'), path.basename(at));
      mkdirSync(path.dirname(seen), { recursive: true });
      writeFileSync(seen, png);
      throw tooFar(project.root, at, part, off, seen);
    };
    if (kind === 'filter') has('filter', () => filterBench({ file, read, sample: readerOf(lens), skia: () => openSkia(lens), keep }));
    else has('theme', () => themeBench({ file, read, name: String(manifest.name ?? '') }));
  }
  return given;
}
const pictureOf = (folder: string, name: string) => path.join(folder, `${name.replace(/[^\w.-]+/g, '-')}.png`);
/** Keeps a picture the first time, and when it is asked to. Whether it did. */
function keeps(file: string, update: boolean, png: Uint8Array): boolean {
  if (!update && existsSync(file)) return false;
  if (!update && process.env.CI) throw new Error(`There is no picture ${path.basename(file)} to compare with. Keep it on your computer with "zwo test" and commit it`);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, png);
  return true;
}
const tooFar = (root: string, file: string, part: number, off: number, seen: string) =>
  new Error(`${path.basename(file)} is ${(part * 100).toFixed(1)}% different, and ${(off * 100).toFixed(1)}% is the most. What was seen is in ${path.relative(root, seen)}`);

/** While a test runs, what it writes is its own, and is said beside it. */
function listens(): { said: string[]; stop: () => void } {
  const said: string[] = [];
  const names = ['log', 'info', 'warn', 'error', 'debug'] as const;
  const was = names.map((n) => console[n]);
  for (const n of names) console[n] = (...all: unknown[]) => void said.push(format(...all));
  return { said, stop: () => names.forEach((n, i) => (console[n] = was[i])) };
}

/** Plays every test, one after the other, each on a table with nothing on it. */
export async function runTests(running: Running): Promise<Result[]> {
  const { project, files, only, update = false, told, begins } = running;
  const { root } = project;
  const results: Result[] = [];
  const add = (r: Result) => {
    results.push(r);
    told(r);
  };
  const loaded = [];
  for (const file of files) loaded.push({ file, ...(await load(file, root)) });
  const chosen = loaded.some((f) => f.all.some((t) => t.how === 'only'));
  const pictures = { root, folder: path.join(root, 'tests', 'pictures'), update };
  const failures = scratch(root, 'failures');
  rmSync(failures, { recursive: true, force: true });
  rmSync(scratch(root, 'pictures'), { recursive: true, force: true });
  let play: Play | null = null;
  const given = await givenIn(running, async (phones = 1, set) => {
    if (!play) {
      play = await running.table();
      await play.page.reset();
    }
    const table = play;
    return (await table.players(phones, set ?? {})).map((p) => new TestPlayer(table, p.id, p.name, pictures));
  });
  try {
    for (const { file, all, spot } of loaded) {
      const at = path.relative(root, file).replaceAll('\\', '/');
      if (!all.length) add(noTestIn(at));
      for (const t of all) {
        const base = { file: at, name: t.name };
        if (only && !t.name.toLowerCase().includes(only.toLowerCase())) continue;
        if (t.how === 'skip' || (chosen && t.how !== 'only')) {
          add({ ...base, how: 'skipped', ms: 0 });
          continue;
        }
        begins?.(base.file, t.name);
        await (play as Play | null)?.page.reset();
        const began = Date.now();
        const most = t.options.timeout ?? MINUTE;
        let late: ReturnType<typeof setTimeout> | undefined;
        const { said, stop } = listens();
        const wrote = () => (said.length ? { said } : {});
        try {
          await Promise.race([
            t.body(given),
            new Promise((_, no) => (late = setTimeout(() => no(new Error(`It took more than ${most / 1000} s`)), most))),
          ]);
          stop();
          add({ ...base, how: 'passed', ms: Date.now() - began, ...wrote() });
        } catch (e) {
          stop();
          // Not of this test: nothing can be played at all.
          if (e instanceof NotBuilt || e instanceof NoChrome) throw e;
          const { message, stack = '' } = e as Error;
          const r: Result = { ...base, how: 'failed', ms: Date.now() - began, error: { message, spot: spot(stack) }, ...wrote() };
          const table = play as Play | null;
          // What there was to see at that moment is worth more than any words.
          const picture = await table?.shot().catch(() => null);
          if (picture) {
            mkdirSync(failures, { recursive: true });
            r.picture = path.join(failures, `${t.name.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 80)}.png`);
            writeFileSync(r.picture, picture);
          }
          const names = (await table?.page.phones().catch(() => [])) ?? [];
          r.console = ((await table?.page.lines().catch(() => [])) ?? [])
            .filter((l) => l.level === 'error' || l.level === 'warn')
            .slice(-6)
            .map((l) => ({ ...l, who: l.phones.map((id) => names.find((p) => p.id === id)?.name).join(', ') }));
          add(r);
        } finally {
          clearTimeout(late);
        }
      }
    }
  } finally {
    for (const f of loaded) f.leave();
  }
  return results;
}

/** A file that ran and had no test in it is a mistake, and never a success. */
export const noTestIn = (file: string): Result => ({ file, name: file, how: 'failed', ms: 0, error: { message: 'There is no test in this file. A test is: test(\'what has to be so\', () => { … })' } });
