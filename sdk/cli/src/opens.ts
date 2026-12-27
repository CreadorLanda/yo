import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as esbuild from 'esbuild';
import { linesAround } from './build.ts';
import { Maps } from './maps.ts';
import { kindOf, MOD_FILE, type Project } from './project.ts';
import { worldsIn } from './studio/worlds.ts';
import { runNodeTests } from './test/mods.ts';
import type { Both, Finding, Manifest, Spot } from './types.ts';

/** Opening takes less than a second. What takes this long never ends. */
const MOST = 20_000;
/** What only a browser has. A world may use it on a phone, and here there is none, so it says nothing of the world. */
const OF_BROWSER = /\b(document|window|navigator|location|localStorage|sessionStorage|Image|Audio|AudioContext|HTML\w*|screen|alert|matchMedia|requestAnimationFrame|XMLHttpRequest)\b.* is not defined/;
const FIX: Both = {
  pt: 'Corrija a linha indicada e volte a abrir no Studio: zwo dev.',
  en: 'Correct the line that is named, and open it in the Studio again: zwo dev.',
};

type Broken = { message: string; stack: string };

/** Opens it once, as `file` would in a test, and answers with what was thrown. */
async function thrownBy(root: string, imports: string, opens: string): Promise<Broken | 'late' | null> {
  const dir = mkdtempSync(path.join(tmpdir(), 'zwo-opens-'));
  const file = path.join(dir, 'opens.test.ts');
  const mark = 'zwo-opens:';
  writeFileSync(file, `import { test } from 'node:test';\n${imports}\ntest('opens', async () => {\n  try {\n    ${opens}\n  } catch (e) {\n    console.log('${mark}' + JSON.stringify({ message: String(e?.message ?? e), stack: String(e?.stack ?? '') }));\n  }\n});\n`);
  try {
    const results = await runNodeTests({ root, files: [file], told: () => {}, most: MOST });
    const said = results.flatMap((r) => r.said ?? []).flatMap((s) => s.split('\n')).find((l) => l.startsWith(mark));
    if (said) return JSON.parse(said.slice(mark.length)) as Broken;
    return results.some((r) => /timed out/.test(r.error?.message ?? '')) ? 'late' : null;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const finding = (at: string, message: Both, spot: Spot | null): Finding => ({ rule: 'opens', level: 'error', path: spot?.file ?? at, line: spot?.line ?? 0, message, fix: FIX, ...(spot ? { spot } : {}) });
const breaks = (what: string): Both => ({ pt: `Não chega a abrir: ${what}`, en: `It does not open: ${what}` });
const LATE: Both = { pt: 'Não chega a abrir: ao fim de 20 segundos ainda não tinha acabado de começar.', en: 'It does not open: after 20 seconds it had not finished starting.' };

async function mod(project: Project & { entry: string }): Promise<Finding[]> {
  const { root, entry } = project;
  const at = path.relative(root, entry).replaceAll('\\', '/');
  const got = await thrownBy(root, "import { group } from '@zwosocial/mod/testing';", `await group(${JSON.stringify(entry)}, ['Yara']);`);
  if (got === 'late') return [finding(at, LATE, null)];
  const said = got && /^The mod did not start: ([^\n]*?)\.\n([\s\S]*)$/.exec(got.message);
  if (!said) return [];
  const [what = ''] = said[2].split('\n').filter(Boolean);
  const place = /main\.js:(\d+):(\d+)/.exec(said[2]);
  return [finding(at, breaks(what || said[1]), place && (await placeOf(project, Number(place[1]), Number(place[2]))))];
}

/** The mod is put together again as its tests do, this time with where each line was written. */
async function placeOf({ root, entry }: { root: string; entry: string }, line: number, column: number): Promise<Spot | null> {
  const { outputFiles } = await esbuild.build({
    ...{ entryPoints: [entry], bundle: true, write: false, format: 'esm', platform: 'neutral', target: 'es2022', logLevel: 'silent' },
    ...{ jsx: 'automatic', jsxImportSource: '@zwosocial/mod', external: ['@zwosocial/mod', '@zwosocial/mod/*'] },
    ...{ outfile: path.join(root, 'main.js'), sourcemap: 'external', absWorkingDir: root },
  });
  const map = outputFiles.find((f) => f.path.endsWith('.map'));
  return map ? new Maps(new Map([['main.js', map.text]]), '.').spot('main.js', line, column) : null;
}

async function world({ root, entry }: { root: string; entry: string }): Promise<Finding[]> {
  const at = path.relative(root, entry).replaceAll('\\', '/');
  const got = await thrownBy(root, "import { play } from '@zwosocial/world/testing';", `await play(${JSON.stringify(at)}, ['Yara']);`);
  if (got === 'late') return [finding(at, LATE, null)];
  if (!got || OF_BROWSER.test(got.message)) return [];
  for (const [, name, line, column] of got.stack.matchAll(/zwo-world-[^/\\]+[/\\]([^\s():]+):(\d+):(\d+)/g)) {
    const file = path.posix.normalize(name.replaceAll('\\', '/'));
    const full = path.join(root, file);
    if (file.startsWith('..') || file.includes('node_modules') || !existsSync(full)) continue;
    return [finding(at, breaks(got.message.split('\n')[0]), { file, line: Number(line), column: Number(column), around: linesAround(readFileSync(full, 'utf8'), Number(line)) })];
  }
  // Nothing of the project is in the way that led there, so it may be of the place where it was opened.
  return [];
}

/**
 * What throws as it opens is seen by nobody but whoever opens it, so it is opened once: a mod in the engine of its tests, and
 * a world on the phones of its own. A game of another kind needs a browser, and a theme and a filter do not run.
 */
export async function lookAtOpening(project: Project, manifest: Manifest | null): Promise<Finding[]> {
  const { root, entry } = project;
  if (project.how !== 'build' || !entry) return [];
  if (path.basename(project.manifest) === MOD_FILE) return kindOf(project.manifest, manifest) === 'mod' ? mod({ ...project, entry }) : [];
  // The kit stands on three.js, which is of the project. Before it is installed nothing can be opened.
  return worldsIn(project).length && existsSync(path.join(root, 'node_modules/three')) ? world({ root, entry }) : [];
}
