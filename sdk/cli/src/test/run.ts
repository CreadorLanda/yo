import * as esbuild from 'esbuild';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Given } from '../../test.d.ts';
import type { Words } from '../lang.ts';
import { readMap, trace } from '../maps.ts';
import { DIST } from '../places.ts';
import type { LineSaid } from '../play/driver.ts';
import { Play, Player } from '../play/play.ts';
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
};

/** Where what is only for looking at goes. The folder tells git by itself to leave it out. */
export function scratch(root: string, name: string): string {
  const dir = path.join(root, '.zwo');
  if (!existsSync(path.join(dir, '.gitignore'))) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, '.gitignore'), '*\n');
  }
  return path.join(dir, name);
}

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
  return all.sort().filter((f) => !asked.length || named.some((n) => f === n || f.startsWith(n + path.sep)) || asked.some((a) => path.relative(root, f).includes(a)));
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
    const file = path.join(folder, `${name.replace(/[^\w.-]+/g, '-')}.png`);
    const now = await this.shot();
    if (update || !existsSync(file)) {
      if (!update && process.env.CI) throw new Error(`There is no picture ${path.basename(file)} to compare with. Keep it on your computer with "zwo test" and commit it`);
      mkdirSync(folder, { recursive: true });
      return writeFileSync(file, now);
    }
    const { part, picture } = await this.table.page.differs(readFileSync(file).toString('base64'), now.toString('base64'));
    if (part <= off) return;
    const seen = path.join(scratch(root, 'pictures'), path.basename(file));
    mkdirSync(path.dirname(seen), { recursive: true });
    writeFileSync(seen, now);
    if (picture) writeFileSync(seen.replace(/\.png$/, '-where.png'), Buffer.from(picture, 'base64'));
    throw new Error(`${path.basename(file)} is ${(part * 100).toFixed(1)}% different, and ${(off * 100).toFixed(1)}% is the most. What was seen is in ${path.relative(root, seen)}`);
  }
}

export type Running = { root: string; files: readonly string[]; only?: string; update?: boolean; w: Words; told: (r: Result) => void; begins?: (file: string, name: string) => void };

/** Plays every test, one after the other, each on a table with nothing on it. */
export async function runTests(play: Play, { root, files, only, update = false, told, begins }: Running): Promise<Result[]> {
  const results: Result[] = [];
  const loaded = [];
  for (const file of files) loaded.push({ file, ...(await load(file, root)) });
  const chosen = loaded.some((f) => f.all.some((t) => t.how === 'only'));
  const pictures = { root, folder: path.join(root, 'tests', 'pictures'), update };
  const failures = scratch(root, 'failures');
  rmSync(failures, { recursive: true, force: true });
  rmSync(scratch(root, 'pictures'), { recursive: true, force: true });
  try {
    for (const { file, all, spot } of loaded)
      for (const t of all) {
        const base = { file: path.relative(root, file).replaceAll('\\', '/'), name: t.name };
        if (only && !t.name.toLowerCase().includes(only.toLowerCase())) continue;
        if (t.how === 'skip' || (chosen && t.how !== 'only')) {
          const r: Result = { ...base, how: 'skipped', ms: 0 };
          results.push(r);
          told(r);
          continue;
        }
        begins?.(base.file, t.name);
        await play.page.reset();
        const began = Date.now();
        const given: Given = {
          play: async (phones = 1, set) => (await play.players(phones, set ?? {})).map((p) => new TestPlayer(play, p.id, p.name, pictures)),
          wait: (ms) => new Promise((r) => setTimeout(r, ms)),
        };
        const most = t.options.timeout ?? MINUTE;
        let late: ReturnType<typeof setTimeout> | undefined;
        try {
          await Promise.race([t.body(given), new Promise((_, no) => (late = setTimeout(() => no(new Error(`It took more than ${most / 1000} s`)), most)))]);
          const r: Result = { ...base, how: 'passed', ms: Date.now() - began };
          results.push(r);
          told(r);
        } catch (e) {
          const { message, stack = '' } = e as Error;
          const r: Result = { ...base, how: 'failed', ms: Date.now() - began, error: { message, spot: spot(stack) } };
          // What there was to see at that moment is worth more than any words.
          const picture = await play.shot().catch(() => null);
          if (picture) {
            mkdirSync(failures, { recursive: true });
            r.picture = path.join(failures, `${t.name.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 80)}.png`);
            writeFileSync(r.picture, picture);
          }
          const names = await play.page.phones().catch(() => []);
          r.console = (await play.page.lines().catch(() => []))
            .filter((l) => l.level === 'error' || l.level === 'warn')
            .slice(-6)
            .map((l) => ({ ...l, who: l.phones.map((id) => names.find((p) => p.id === id)?.name).join(', ') }));
          results.push(r);
          told(r);
        } finally {
          clearTimeout(late);
        }
      }
  } finally {
    for (const f of loaded) f.leave();
  }
  return results;
}
