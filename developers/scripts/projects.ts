/**
 * The projects that the pages write, as folders that the command line can build. Each one
 * begins as `zwo new` would leave it, and has the files of the page in place of the
 * template's.
 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { creationBlocks, REPO, ROOT, type Block, type Lang } from './blocks';

export const CLI = join(REPO, 'sdk/cli');
export const ZWO = join(CLI, 'dist/zwo.mjs');
/** Everything that is built here. The packages lie at its root, where every project finds them. */
export const WORK = join(ROOT, '.code');

export type Kind = 'mod' | 'game';
export type Project = { lang: Lang; page: string; name: string; kind: Kind; folder: string; blocks: Block[] };

const TEMPLATE: Record<Kind, string> = { mod: 'mod-message', game: 'canvas' };
export const kindOf = (b: Block): Kind => (b.page.includes('/games/') || b.title?.endsWith('zwo-game.json') ? 'game' : 'mod');
const slug = (page: string) => page.replace(/^creations\//, '').replaceAll('/', '-');

/** The packages as `zwo new` brings them along, and what TypeScript and the tests of a mod need. */
export function bringPackages(): void {
  if (!existsSync(join(CLI, 'dist/packages/mod/dist/chat.d.ts'))) throw new Error('The command line is not built. Run "bun install" in sdk/mod, sdk/games and sdk/cli, and then "node build.mjs" in sdk/cli.');
  rmSync(WORK, { recursive: true, force: true });
  const to = join(WORK, 'node_modules');
  for (const name of ['mod', 'games']) cpSync(join(CLI, 'dist/packages', name), join(to, '@zwosocial', name), { recursive: true });
  for (const it of ['package.json', 'dist/test.d.ts', 'dist/test.mjs']) {
    mkdirSync(dirname(join(to, 'zwo', it)), { recursive: true });
    cpSync(join(CLI, it), join(to, 'zwo', it));
  }
  for (const name of ['esbuild', '@esbuild']) cpSync(join(CLI, 'node_modules', name), join(to, name), { recursive: true });
}

/** An object that a page shows a part of, with or without the braces around it. */
export function readPart(b: Block): Record<string, unknown> {
  const text = b.text.trim();
  try {
    return JSON.parse(text.startsWith('{') ? text : `{ ${text.replace(/,\s*$/, '')} }`) as Record<string, unknown>;
  } catch (e) {
    throw new Error(`${b.file}:${b.line}: this is not JSON: ${(e as Error).message}`);
  }
}

const isFolder = (at: string) => existsSync(at) && statSync(at).isDirectory();

export function projectsOf(lang: Lang): Project[] {
  const all = new Map<string, Project>();
  for (const b of creationBlocks(lang)) {
    if (!b.project) continue;
    // A page may go on with the project of another one.
    const page = b.of ?? b.page;
    const key = `${slug(page)}-${b.project}`;
    let it = all.get(key);
    if (!it) all.set(key, (it = { lang, page, name: b.project, kind: kindOf(b), folder: join(WORK, lang, key), blocks: [] }));
    if (!b.title) throw new Error(`${b.file}:${b.line}: a block of a project needs a title, which is the path of its file`);
    it.blocks.push(b);
  }
  return [...all.values()];
}

export function writeProject(p: Project): void {
  const from = join(CLI, 'templates', TEMPLATE[p.kind]);
  mkdirSync(p.folder, { recursive: true });
  // Its page, its pictures and its settings. Not its code: every line of that is on the page.
  for (const name of readdirSync(from)) if (!['src', 'tests', 'README.md', 'template.json', '_gitignore'].includes(name)) cpSync(join(from, name), join(p.folder, name), { recursive: true });
  const called = p.blocks.find((b) => b.called)?.called ?? p.name;
  const fill = (text: string) => text.replaceAll('{{id}}', `ao.exemplo.${p.name}`).replaceAll('{{name}}', called).replaceAll('{{creator}}', 'exemplo').replaceAll('{{slug}}', p.name);
  const go = (folder: string) => {
    for (const name of readdirSync(folder)) {
      const at = join(folder, name);
      if (isFolder(at)) go(at);
      else if (/\.(json|html|css)$/.test(name)) writeFileSync(at, fill(readFileSync(at, 'utf8')));
    }
  };
  go(p.folder);
  for (const b of p.blocks) {
    const at = join(p.folder, b.title!);
    mkdirSync(dirname(at), { recursive: true });
    if (/zwo-(mod|game)\.json$/.test(b.title!) && existsSync(at)) {
      const now = { ...(JSON.parse(readFileSync(at, 'utf8')) as object), ...readPart(b) };
      writeFileSync(at, `${JSON.stringify(now, null, 2)}\n`);
    } else writeFileSync(at, `${b.text}\n`);
  }
}
