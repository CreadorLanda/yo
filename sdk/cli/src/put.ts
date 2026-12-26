import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Package } from './files.ts';

/** In a folder that was written here: what was written, so that the next time only that is taken away. It never goes in a package. */
const MARK = '.zwo-build';

function marked(folder: string): string[] | null {
  try {
    const list = JSON.parse(readFileSync(path.join(folder, MARK), 'utf8')) as unknown;
    return Array.isArray(list) ? list.filter((f): f is string => typeof f === 'string') : null;
  } catch {
    return null;
  }
}
const inside = (folder: string, it: string) => it === folder || it.startsWith(folder + path.sep);

/** Whether there is something in it that was not written here. */
export const hasOthers = (folder: string): boolean => existsSync(folder) && readdirSync(folder).length > 0 && marked(folder) === null;

/**
 * Writes a package in a folder. What is there and is somebody else's stays: only what
 * this wrote the last time, and is not in the package any more, goes.
 */
export function putPackage(files: Package, folder: string): void {
  mkdirSync(folder, { recursive: true });
  const real = realpathSync(folder);
  // The list came with the project, and a folder of it may lead somewhere else.
  const isHere = (file: string) => inside(real, realpathSync(path.dirname(file)));
  for (const old of marked(folder) ?? []) {
    const file = path.resolve(folder, old);
    if (!files.has(old) && inside(folder, file) && existsSync(file) && isHere(file)) rmSync(file, { force: true });
  }
  for (const f of files.values()) {
    const file = path.join(folder, f.path);
    mkdirSync(path.dirname(file), { recursive: true });
    if (!isHere(file)) throw new Error(`${path.dirname(file)} leads out of ${folder}`);
    if (f.from && f.from !== file) cpSync(f.from, file);
    else if (!f.from) writeFileSync(file, f.read());
  }
  writeFileSync(path.join(folder, MARK), `${JSON.stringify([...files.keys()])}\n`);
}
