import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Built } from './build.ts';
import { treeHash } from './files.ts';
import { Maps } from './maps.ts';
import { configFolder } from './places.ts';
import type { Project } from './project.ts';
import { scratch } from './scratch.ts';
import type { Begun, Memory } from './send.ts';

/** What stays on this computer of what was sent from it. */
const KEPT_MAPS = 12;

/** Where an upload was, for one folder. Somebody whose light went out goes on from there. */
export function memoryOf(root: string): Memory {
  const file = path.join(configFolder(), 'uploads', `${Buffer.from(root).toString('base64url').slice(-120)}.json`);
  return {
    get() {
      try {
        return JSON.parse(readFileSync(file, 'utf8')) as Begun;
      } catch {
        return null;
      }
    },
    set(it) {
      if (!it) return rmSync(file, { force: true });
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, JSON.stringify(it));
    },
  };
}

/** The maps of what was sent stay here, so that what breaks on a tester's phone is told in the lines of its author. */
export function keepMaps(project: Project, built: Built): void {
  if (!built.maps.size) return;
  const folder = path.join(scratch(project.root, 'sent'), treeHash(built.files.values()));
  mkdirSync(folder, { recursive: true });
  for (const [name, map] of built.maps) writeFileSync(path.join(folder, `${name.replaceAll('/', '__')}.map`), map);
  const all = readdirSync(path.dirname(folder)).map((f) => path.join(path.dirname(folder), f));
  for (const old of all.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs).slice(KEPT_MAPS)) rmSync(old, { recursive: true, force: true });
}

/** The maps of a version that was sent from this folder, by its hash. */
export function mapsOf(project: Project | null, hash: string | undefined): Maps | null {
  const folder = project && hash && /^[0-9a-f]{64}$/.test(hash) ? path.join(scratch(project.root, 'sent'), hash) : null;
  if (!folder || !existsSync(folder)) return null;
  const maps = new Map(readdirSync(folder).map((f) => [f.replace(/\.map$/, '').replaceAll('__', '/'), readFileSync(path.join(folder, f), 'utf8')]));
  return new Maps(maps, path.relative(project!.root, project!.out).replaceAll('\\', '/') || '.');
}

