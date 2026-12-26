import { watch, type FSWatcher } from 'node:fs';
import { readdir } from 'node:fs/promises';
import path from 'node:path';

const SKIPPED = new Set(['node_modules', '.git']);

/** `ready`: from here on nothing that is saved is missed. */
export type Ear = { ready: Promise<void>; close(): void };

/**
 * Hears when something changes in a folder, however deep, and says so once it
 * has been quiet for `quiet` ms: an editor saves in several steps, and an engine
 * takes seconds to write what it exports. One that never stops is told all the
 * same after `most`.
 *
 * Linux has no way of hearing a whole tree, so there each folder has an ear.
 */
export function watchTree(
  root: string,
  { quiet, most = quiet * 20, skip = [], changed }: { quiet: number; most?: number; skip?: readonly string[]; changed: () => void },
): Ear {
  const ears = new Map<string, FSWatcher>();
  const whole = process.platform === 'darwin' || process.platform === 'win32';
  let timer: ReturnType<typeof setTimeout> | undefined;
  let since = 0;
  let closed = false;

  const out = (full: string) =>
    skip.some((s) => full === s || full.startsWith(s + path.sep)) || full.split(path.sep).some((part) => SKIPPED.has(part));
  const heard = () => {
    since ||= Date.now();
    clearTimeout(timer);
    timer = setTimeout(
      () => {
        since = 0;
        changed();
      },
      Math.max(0, Math.min(quiet, most - (Date.now() - since))),
    );
  };
  const listen = (dir: string) => {
    if (closed || ears.has(dir)) return;
    try {
      const ear = watch(dir, { recursive: whole }, (_, name) => {
        const full = name ? path.join(dir, String(name)) : dir;
        if (out(path.relative(root, full) ? full : root)) return;
        heard();
        // It may be a folder that was not there before, with files in it by now.
        if (!whole) void grow(full);
      });
      const gone = () => {
        ear.close();
        if (ears.get(dir) === ear) ears.delete(dir);
      };
      ear.on('error', gone);
      ears.set(dir, ear);
    } catch {
      /* It went away between being seen and being heard. */
    }
  };
  const grow = async (dir: string): Promise<void> => {
    if (closed || out(dir)) return;
    const inside = await readdir(dir, { withFileTypes: true }).catch(() => null);
    if (!inside) {
      // Not a folder, or no longer one.
      ears.get(dir)?.close();
      ears.delete(dir);
      return;
    }
    listen(dir);
    await Promise.all(inside.filter((it) => it.isDirectory()).map((it) => grow(path.join(dir, it.name))));
  };
  if (whole) listen(root);
  const ready = whole ? Promise.resolve() : grow(root);

  return {
    ready,
    close() {
      closed = true;
      clearTimeout(timer);
      for (const ear of ears.values()) ear.close();
      ears.clear();
    },
  };
}
