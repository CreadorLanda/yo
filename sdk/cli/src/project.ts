import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { EXIT, Fail } from './fail.ts';
import { readJson, type JsonError } from './json.ts';
import type { Words } from './lang.ts';
import type { Kind, Manifest } from './types.ts';

export const GAME_FILE = 'zwo-game.json';
export const MOD_FILE = 'zwo-mod.json';
export const CONFIG_FILE = 'zwo.config.json';
const MANIFESTS = [GAME_FILE, MOD_FILE] as const;

/** A folder on this computer that is, or becomes, a package. */
export type Project = {
  root: string;
  /**
   * `folder`: it is a package as it is, like the export of an engine. `build`: the
   * command line puts it together. `run`: another program does, and leaves it in `out`.
   */
  how: 'folder' | 'build' | 'run';
  /** Where the package ends up, in full. */
  out: string;
  /** `build` only. */
  entry?: string;
  /** Files that go in as they are. */
  public?: string;
  /** `run` only: the command, as it is typed. */
  run?: string;
  /** The manifest that its author writes, in full. */
  manifest: string;
};

const isFile = (p: string) => existsSync(p) && statSync(p).isFile();
const isFolder = (p: string) => existsSync(p) && statSync(p).isDirectory();

/** The words for a JSON file that cannot be read, with its line. */
export function jsonFail(file: string, error: JsonError, w: Words): Fail {
  return new Fail('json', w.project.json(file, error.line, error.column), { why: w.project.jsonWhy[error.what] });
}

function readObject(file: string, root: string, w: Words): Record<string, unknown> {
  const got = readJson(readFileSync(file, 'utf8'));
  const name = path.relative(root, file) || path.basename(file);
  if ('error' in got) throw jsonFail(name, got.error, w);
  if (typeof got.value !== 'object' || got.value === null || Array.isArray(got.value)) throw new Fail('json', w.project.notObject(name));
  return got.value as Record<string, unknown>;
}

const manifestIn = (folder: string) => MANIFESTS.map((f) => path.join(folder, f)).find(isFile);

/** The nearest folder, from here up, that is a project. */
export function rootOf(from: string): string | null {
  for (let at = path.resolve(from); ; at = path.dirname(at)) {
    if (isFile(path.join(at, CONFIG_FILE)) || manifestIn(at)) return at;
    if (at === path.dirname(at)) return null;
  }
}

/**
 * What is in a folder. Asked for by name, only that folder is looked at: a slip
 * in the name must not open the project around it.
 */
export function openProject(folder: string | undefined, cwd: string, w: Words): Project {
  const asked = folder === undefined ? null : path.resolve(cwd, folder);
  if (asked && !isFolder(asked)) throw new Fail('project.folder', w.project.noFolder(folder!), { code: EXIT.misuse });
  const root = asked ? (isFile(path.join(asked, CONFIG_FILE)) || manifestIn(asked) ? asked : null) : rootOf(cwd);
  if (!root) throw new Fail('project.none', w.project.none(folder ?? '.'), { why: w.project.noneWhy, next: 'zwo new' });

  const file = path.join(root, CONFIG_FILE);
  if (!isFile(file)) return { root, how: 'folder', out: root, manifest: manifestIn(root)! };

  const config = readObject(file, root, w);
  const wrong = (field: string, why: string) => new Fail('config', w.project.config(field), { why });
  const within = (value: unknown, field: string, other?: string): string => {
    const said = value ?? other;
    if (typeof said !== 'string' || !said.trim()) throw wrong(field, w.project.wantsPath);
    const full = path.resolve(root, said);
    // A file somebody else wrote must not make the build write, or read, around the project.
    if (path.relative(root, full).startsWith('..') || path.isAbsolute(path.relative(root, full))) throw wrong(field, w.project.outside);
    return full;
  };
  if (config.run !== undefined) {
    if (typeof config.run !== 'string' || !config.run.trim()) throw wrong('run', w.project.wantsCommand);
    const out = within(config.out, 'out', 'build');
    if (out === root) throw wrong('out', w.project.outIsRoot);
    const open = config.public === undefined ? undefined : within(config.public, 'public');
    const manifest = (open && manifestIn(open)) ?? manifestIn(root) ?? manifestIn(out) ?? path.join(open ?? out, GAME_FILE);
    return { root, how: 'run', out, run: config.run, public: open, manifest };
  }
  const build = config.build;
  // Neither of the two is there. What is there is what whoever wrote it will look for.
  if (build === undefined) throw new Fail('config', w.project.noHow(Object.keys(config)), { why: w.project.noHowWhy });
  if (typeof build !== 'object' || build === null || Array.isArray(build)) throw wrong('build', w.project.wantsBuild);
  const { entry, public: open, out } = build as Record<string, unknown>;
  const full = { entry: within(entry, 'build.entry'), public: within(open, 'build.public', 'public'), out: within(out, 'build.out', 'dist') };
  if (!isFile(full.entry)) throw wrong('build.entry', w.project.missing(path.relative(root, full.entry)));
  // What is built is written over, so nothing that somebody wrote may be in it.
  const holds = (folder: string, it: string) => !path.relative(folder, it).startsWith('..');
  if (holds(full.out, full.public) || holds(full.out, full.entry) || holds(full.public, full.out)) throw wrong('build.out', w.project.outIsRoot);
  const manifest = manifestIn(full.public) ?? manifestIn(root);
  if (!manifest) throw new Fail('project.manifest', w.project.noManifest(path.relative(root, full.public) || '.'), { next: 'zwo new' });
  return { root, how: 'build', ...full, manifest };
}

/** The kind of what a manifest describes: the file says game or mod, and a mod says which sort. */
export function kindOf(file: string, manifest: Manifest | null): Kind {
  if (path.basename(file) === GAME_FILE) return 'game';
  return manifest?.kind === 'theme' || manifest?.kind === 'filter' ? manifest.kind : 'mod';
}

export function readManifest(file: string, root: string, w: Words): Manifest {
  return readObject(file, root, w);
}
