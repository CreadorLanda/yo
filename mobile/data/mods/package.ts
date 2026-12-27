import { packageOf } from '@/data/creations/install';
import type { Installed } from '@/data/creations/installed';
import { readManifest } from '@/data/creations/manifest';
import { isPath } from '@/data/creations/model';
import type { ModFiles, ModScript } from '@/data/mods/host';
import { pictureSize } from '@/data/mods/picture-size';

/** A mod that is installed, ready for an engine. */
export type Loaded = Omit<ModScript, 'kept'> & {
  /** Where a file of `resources/` is on this phone. */
  address: (name: string) => string | undefined;
};

const PICTURE = /\.(png|jpe?g|webp|gif)$/i;
const SOUND = /\.(mp3|m4a|ogg|wav)$/i;

/** One version of each: its files do not change, so what was read of them stays right. */
const loaded = new Map<string, Promise<Loaded | null>>();

/** Null when there is no script in it, or when a file is no longer what was sealed. */
export function loadMod(it: Installed): Promise<Loaded | null> {
  const key = `${it.id} ${it.hash}`;
  let known = loaded.get(key);
  if (!known) {
    if (loaded.size > 40) loaded.clear();
    known = read(it).catch(() => null);
    loaded.set(key, known);
    void known.then((got) => {
      if (!got) loaded.delete(key);
    });
  }
  return known;
}
export const forgetLoaded = (): void => loaded.clear();

async function read(it: Installed): Promise<Loaded | null> {
  const files = packageOf(it);
  const manifest = readManifest(it.manifest, {
    id: it.id, kind: it.kind, release: it.release, files: files.files, permissions: it.permissions, network: it.network,
  });
  const script = manifest?.mod?.script;
  if (!script) return null;
  const source = await files.text(script);
  if (source === null) return null;
  const folder = manifest?.mod?.resources?.replace(/\/*$/, '/') ?? 'resources/';
  const own = [...files.files.keys()].filter((path) => path.startsWith(folder));
  const sizes: Record<string, readonly [number, number]> = {};
  await Promise.all(
    own.map(async (path) => {
      const name = path.slice(folder.length);
      if (SOUND.test(name)) sizes[name] = [0, 0];
      else if (PICTURE.test(name)) {
        const bytes = await files.bytes(path);
        const size = bytes && pictureSize(bytes);
        if (size) sizes[name] = size;
      }
    }),
  );
  const known: ModFiles = Object.freeze(sizes);
  return {
    id: it.id,
    release: it.release,
    name: it.name,
    source,
    files: known,
    permissions: it.permissions,
    address: (name) => (isPath(name) && Object.hasOwn(known, name) ? files.address(folder + name) ?? undefined : undefined),
  };
}
