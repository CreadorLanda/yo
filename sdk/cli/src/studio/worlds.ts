import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'esbuild';
import type { Project } from '../project.ts';
import type { WorldSeen } from './protocol.ts';

/** The world files of a project (docs/tech/worlds.md): which there are, and how the editor reads and writes them. */

const ENDS = '.world.json';
const DEEP = 6;
const MOST = 24;
const hashOf = (text: string) => createHash('sha1').update(text).digest('hex').slice(0, 16);

/** Every one that its author wrote, with a name that is another when what it says is another. */
export function worldsIn({ root, how, out }: Project): WorldSeen[] {
  const found: string[] = [];
  const look = (dir: string, deep: number) => {
    let all;
    try {
      all = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const it of all) {
      const full = path.join(dir, it.name);
      if (it.name.startsWith('.') || it.name === 'node_modules' || (how !== 'folder' && full === out)) continue;
      if (it.isDirectory() && deep < DEEP) look(full, deep + 1);
      else if (it.isFile() && it.name.endsWith(ENDS) && found.length < MOST) found.push(full);
    }
  };
  look(root, 0);
  return found.sort().flatMap((full) => {
    try {
      return [{ file: path.relative(root, full).replaceAll('\\', '/'), hash: hashOf(readFileSync(full, 'utf8')) }];
    } catch {
      return [];
    }
  });
}

/** Where a world is, when it is one of this project and nothing else. */
function fileOf(project: Project, name: unknown): string | null {
  if (typeof name !== 'string' || !name.endsWith(ENDS)) return null;
  const full = path.resolve(project.root, name);
  if (!existsSync(full)) return null;
  // Neither its name nor a link may lead out of the project.
  const within = path.relative(realpathSync(project.root), realpathSync(full));
  return within.startsWith('..') || path.isAbsolute(within) ? null : full;
}
export function readWorldFile(project: Project, name: unknown): { text: string; hash: string } | null {
  const file = fileOf(project, name);
  if (!file) return null;
  const text = readFileSync(file, 'utf8');
  return { text, hash: hashOf(text) };
}
/**
 * Writes a world, unless somebody else wrote it since `was`: then it answers with what they wrote, and nothing of theirs is
 * lost. It is written beside and then takes the place of the old one, so that nobody ever reads half of it.
 */
export function writeWorldFile(project: Project, name: unknown, text: unknown, was: unknown): { hash: string; text?: string } | null {
  const file = fileOf(project, name);
  if (!file || typeof text !== 'string') return null;
  const now = readFileSync(file, 'utf8');
  if (now === text) return { hash: hashOf(now) };
  if (hashOf(now) !== was) return { hash: hashOf(now), text: now };
  const beside = path.join(path.dirname(realpathSync(file)), `.${path.basename(file)}.${process.pid}~`);
  writeFileSync(beside, text);
  renameSync(beside, realpathSync(file));
  return { hash: hashOf(text) };
}

const SCRIPT = /\.[cm]?[jt]sx?$/;
/** The scripts of the game, one after the other. */
export function codeIn({ entry }: Project): string {
  if (!entry) return '';
  const all: string[] = [];
  const look = (dir: string, deep: number): void => {
    try {
      for (const it of readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, it.name);
        if (it.isDirectory()) {
          if (deep < 3 && it.name !== 'node_modules' && !it.name.startsWith('.')) look(full, deep + 1);
        } else if (SCRIPT.test(it.name) && all.length < 80) all.push(readFileSync(full, 'utf8'));
      }
    } catch {
      // A folder that cannot be read says nothing.
    }
  };
  look(path.dirname(entry), 0);
  return all.join('\n');
}
/** Whether the game lets people hang from edges, which one of its scripts says to the kit. Then they get higher than a jump. */
export const hangsIn = (project: Project): boolean => /\bhands\s*:\s*true\b/.test(codeIn(project));

const MODEL = /^[a-z][a-z0-9_-]{0,39}\.glb$/;
/** A model of the creator goes beside the page of the game, where the kit looks for it as `my.<name>`. */
export function writeModel(project: Project, name: unknown, data: unknown): boolean {
  const folder = project.public ?? (project.how === 'folder' ? project.root : null);
  if (!folder || typeof name !== 'string' || !MODEL.test(name) || typeof data !== 'string') return false;
  const bytes = Buffer.from(data, 'base64');
  // Every binary glTF begins with these four letters.
  if (bytes.subarray(0, 4).toString('latin1') !== 'glTF') return false;
  writeFileSync(path.join(folder, name), bytes);
  return true;
}
/** The models that there are, by the name that they have in a world. */
export const modelsIn = (files: Iterable<string>): string[] => [...files].filter((f) => MODEL.test(f)).map((f) => `my.${f.slice(0, -4)}`);

/**
 * While it is being made, each world knows which file it came from, so that a phone can take what changed in it without
 * beginning again. Nobody sees it: it is not among the fields of the world.
 */
export const FROM = 'zwo.file';
export const worldModule = (root: string): Plugin => ({
  name: 'zwo-world',
  setup(build) {
    build.onLoad({ filter: /\.world\.json$/ }, ({ path: full }) => {
      const contents = readFileSync(full, 'utf8');
      try {
        JSON.parse(contents);
      } catch {
        return { contents, loader: 'json' };
      }
      const name = path.relative(root, full).replaceAll('\\', '/');
      return {
        contents: `const world = ${contents};\nObject.defineProperty(world, Symbol.for(${JSON.stringify(FROM)}), { value: ${JSON.stringify(name)} });\nexport default world;`,
        loader: 'js',
      };
    });
  },
});
