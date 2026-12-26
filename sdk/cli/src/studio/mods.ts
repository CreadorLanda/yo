import { askNet, type Get } from '@/data/mods/net';
import type { Asked } from '@/data/mods/host';
import { pictureSize } from '@/data/mods/picture-size';
import { Fail } from '../fail.ts';
import type { Package } from '../files.ts';
import type { Manifest } from '../types.ts';
import type { Round } from './protocol.ts';

/** What the Studio does for a mod with the app's own code (mobile/data/mods). */

const PICTURE = /\.(png|jpe?g|webp|gif)$/i;
const SOUND = /\.(mp3|m4a|ogg|wav)$/i;

/** Where the script of a mod is, and what it may show, as the app reads them from a package (mobile/data/mods/package.ts). */
export function modOf(files: Package, manifest: Manifest | null): NonNullable<Round['mod']> {
  const script = manifest?.script as { entry?: unknown } | undefined;
  const entry = typeof script?.entry === 'string' ? script.entry : 'main.js';
  const resources = typeof manifest?.resources === 'string' ? `${manifest.resources.replace(/\/*$/, '')}/` : 'resources/';
  const own: Record<string, [number, number]> = {};
  for (const f of files.values()) {
    if (!f.path.startsWith(resources)) continue;
    const name = f.path.slice(resources.length);
    if (SOUND.test(name)) own[name] = [0, 0];
    else if (PICTURE.test(name)) {
      const size = pictureSize(f.read());
      if (size) own[name] = size;
    }
  }
  return { entry, resources, files: own };
}

/** A request of a mod: only to the hosts of its manifest, and held to the same as in the app. */
export async function fetchFor(manifest: Manifest | null, raw: unknown): Promise<unknown> {
  const asked = manifest?.permissions;
  const hosts =
    Array.isArray(asked) && asked.includes('network') && Array.isArray(manifest?.network)
      ? manifest.network.filter((h): h is string => typeof h === 'string')
      : [];
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<Asked>;
  const request: Asked = {
    url: String(r.url ?? ''),
    method: String(r.method ?? 'GET'),
    headers: Object.fromEntries(Object.entries(r.headers ?? {}).map(([k, v]) => [k, String(v)])),
    ...(typeof r.body === 'string' ? { body: r.body } : {}),
  };
  try {
    return await askNet(request, hosts, fetch as unknown as Get);
  } catch (e) {
    const { code, message } = e as Error & { code?: string };
    throw new Fail(code ?? 'offline', message);
  }
}
