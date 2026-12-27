/**
 * The files of a mod, a theme or a filter, brought to the phone one by one and
 * checked against the seal (docs/tech/creators.md, sections 1 and 3). Games do
 * not come this way: their page brings its own, from an address that has the
 * hash of the seal in it. Pure: what touches the disk and the network is in
 * `shelf.ts`, and is handed over.
 */
export type PackageFile = { hash: string; size: number };

/** Where the files of one version are kept. A file only gets its name once its hash was checked, so one that has it is whole. */
export type Shelf = {
  has: (path: string) => Promise<boolean>;
  /** Fetches it to a place of its own, and says what came. Throws `Unreachable` when nothing did. */
  bring: (path: string, most: number) => Promise<PackageFile>;
  /** The same from another version that is already on the phone. False when it is not there. */
  borrow: (path: string, from: { shelf: Shelf; path: string }) => Promise<boolean>;
  /** What came is what it should be. */
  settle: (path: string) => Promise<void>;
  /** It is not, or nobody wants it any more. */
  discard: (path: string) => Promise<void>;
  /** All of it, or null when it is not there. */
  read: (path: string) => Promise<Uint8Array | null>;
  /** An address for a picture, a sound or a font. */
  address: (path: string) => string;
  digest: (bytes: Uint8Array) => Promise<string>;
  /** Every file of this version. */
  drop: () => Promise<void>;
};

/** The network, or the server, is not there now. What was brought stays, and the next time goes on from it. */
export class Unreachable extends Error {
  constructor() {
    super('unreachable');
  }
}
/** What came is not what was reviewed. */
export class Tampered extends Error {
  constructor(public path: string) {
    super(`not what was sealed: ${path}`);
  }
}
/** The person changed their mind. */
export class Stopped extends Error {
  constructor() {
    super('stopped');
  }
}

/** At once. More only makes each one slower on a phone's network. */
const TOGETHER = 4;
const WAITS_MS = [600, 2500];

type Had = { shelf: Shelf; files: ReadonlyMap<string, PackageFile> };

export type Bringing = {
  shelf: Shelf;
  files: ReadonlyMap<string, PackageFile>;
  /** An older version on this phone: what did not change is not paid for again. */
  had?: Had;
  /** From 0 to 1, by weight. */
  onProgress?: (done: number) => void;
  signal?: { aborted: boolean };
  wait?: (ms: number) => Promise<void>;
};

export async function bringPackage({ shelf, files, had, onProgress, signal, wait = (ms) => new Promise((r) => setTimeout(r, ms)) }: Bringing): Promise<void> {
  const whole = [...files.values()].reduce((sum, f) => sum + f.size, 0) || 1;
  const older = new Map([...(had?.files ?? [])].map(([path, f]) => [f.hash, path]));
  let brought = 0;
  const stop = () => {
    if (signal?.aborted) throw new Stopped();
  };

  const one = async (path: string, want: PackageFile): Promise<void> => {
    stop();
    if (await shelf.has(path)) return;
    const same = older.get(want.hash);
    if (had && same !== undefined && (await shelf.borrow(path, { shelf: had.shelf, path: same }))) {
      // It was whole when it came, but it is a file on a phone since then.
      const bytes = await had.shelf.read(same);
      if (bytes && bytes.length === want.size && (await shelf.digest(bytes)) === want.hash) return shelf.settle(path);
      await shelf.discard(path);
    }
    for (let time = 0; ; time++) {
      stop();
      try {
        const came = await shelf.bring(path, want.size);
        if (came.size === want.size && came.hash === want.hash) return await shelf.settle(path);
        await shelf.discard(path);
        // Cut short by a proxy or a hotel's page, it may still come right. The same thing twice is not chance.
        if (time > 0) throw new Tampered(path);
      } catch (e) {
        if (e instanceof Tampered) throw e;
        await shelf.discard(path);
        if (time >= WAITS_MS.length) throw e;
      }
      await wait(WAITS_MS[Math.min(time, WAITS_MS.length - 1)]);
    }
  };

  // The largest first, so that the last seconds are not one file by itself.
  const queue = [...files].sort(([, a], [, b]) => b.size - a.size);
  let failed: unknown = null;
  const work = async () => {
    while (failed === null) {
      const next = queue.shift();
      if (!next) return;
      const [path, file] = next;
      try {
        await one(path, file);
        brought += file.size;
        onProgress?.(Math.min(1, brought / whole));
      } catch (e) {
        failed ??= e;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(TOGETHER, files.size) }, work));
  if (failed !== null) throw failed;
}

/** One file, checked again before anything is made of it: what runs is what was sealed, however long it has been here. */
export async function readSealed(shelf: Shelf, path: string, files: ReadonlyMap<string, PackageFile>): Promise<Uint8Array | null> {
  const want = files.get(path);
  const bytes = want ? await shelf.read(path) : null;
  if (!want || !bytes) return null;
  if (bytes.length !== want.size || (await shelf.digest(bytes)) !== want.hash) throw new Tampered(path);
  return bytes;
}
