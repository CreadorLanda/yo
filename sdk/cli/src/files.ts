import { createHash } from 'node:crypto';
import { createReadStream, readFileSync } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';

/** One file of a package: its place in it, what it weighs, and what it says. */
export type Packed = {
  /** With `/` between folders, on every computer. */
  path: string;
  size: number;
  sha256: string;
  read(): Uint8Array;
  /** Where it is on this computer. What was built only in memory is nowhere. */
  from?: string;
};
export type Package = Map<string, Packed>;

export const sha256 = (data: Uint8Array | string): string => createHash('sha256').update(data).digest('hex');

export const packed = (where: string, data: Uint8Array): Packed => ({ path: where, size: data.length, sha256: sha256(data), read: () => data });

/** The hash of a whole package (contract, section 3): one line for each file, in the order of the bytes of their paths. */
export function treeHash(files: Iterable<Pick<Packed, 'path' | 'size' | 'sha256'>>): string {
  const all = [...files].map((f) => ({ ...f, key: Buffer.from(f.path) })).sort((a, b) => Buffer.compare(a.key, b.key));
  const sum = createHash('sha256');
  for (const f of all) sum.update(`${f.path}\0${f.size}\0${f.sha256}\n`);
  return sum.digest('hex');
}

export const weightOf = (files: Iterable<Pick<Packed, 'size'>>): number => {
  let n = 0;
  for (const f of files) n += f.size;
  return n;
};

/** What systems and tools leave in a folder without asking. None of it was meant for a package. */
const LITTER = new Set(['Thumbs.db', 'desktop.ini', 'node_modules', '__MACOSX']);
const isLitter = (name: string) => name.startsWith('.') || LITTER.has(name);

/** What was already read, by where it is, when it changed and what it weighs. A game is hashed again on each save. */
const known = new Map<string, { at: number; size: number; sha256: string }>();

async function hashed(from: string, at: number, size: number): Promise<string> {
  const was = known.get(from);
  if (was && was.at === at && was.size === size) return was.sha256;
  const sum = createHash('sha256');
  for await (const part of createReadStream(from)) sum.update(part as Buffer);
  const it = { at, size, sha256: sum.digest('hex') };
  known.set(from, it);
  return it.sha256;
}

/**
 * What lies beside a package that is a folder as it is, and is for whoever makes it: the tests, what npm and TypeScript write,
 * and the text that says what it is. None of it goes with the package.
 */
const ASIDE = new Set(['package.json', 'package-lock.json', 'npm-shrinkwrap.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lock', 'bun.lockb', 'tsconfig.json', 'README.md']);
export function withoutAside(files: Package): Package {
  // A folder of another kind may have that name in a game that somebody exported: it is of tests when there is one in it.
  const tests = [...files.keys()].some((f) => /^tests\/(?:.*\/)?[^/]+\.test\.[cm]?[jt]sx?$/.test(f));
  return new Map([...files].filter(([f]) => !ASIDE.has(f) && !(tests && f.startsWith('tests/'))));
}

/** Every file of a folder, as a package. */
export async function readFolder(folder: string): Promise<Package> {
  const found: { path: string; from: string }[] = [];
  const look = async (dir: string, within: string): Promise<void> => {
    for (const it of await readdir(dir, { withFileTypes: true })) {
      if (isLitter(it.name)) continue;
      const from = path.join(dir, it.name);
      const where = within + it.name;
      // A link may lead out of the folder. What it leads to is taken, as whoever made it sees it there.
      const kind = it.isSymbolicLink() ? await stat(from).catch(() => null) : it;
      if (kind?.isDirectory()) await look(from, `${where}/`);
      else if (kind?.isFile()) found.push({ path: where, from });
    }
  };
  await look(folder, '');
  const all: Package = new Map();
  const queue = found.values();
  const work = async () => {
    for (const { path: where, from } of queue) {
      const s = await stat(from).catch(() => null);
      // An engine that is still exporting takes files away as we look.
      if (!s) continue;
      const hash = await hashed(from, s.mtimeMs, s.size).catch(() => null);
      if (hash) all.set(where, { path: where, size: s.size, sha256: hash, from, read: () => readFileSync(from) });
    }
  };
  await Promise.all(Array.from({ length: 8 }, work));
  return new Map([...all].sort(([a], [b]) => (a < b ? -1 : 1)));
}
