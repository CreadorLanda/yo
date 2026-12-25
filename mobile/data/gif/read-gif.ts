import { readGIFInfo, readWebPAnimation } from '@/data/custom-wink';
import { readFileBytes } from '@/data/file-bytes';

/** A picture that moves, as it is inside its file. `mark` tells two of them apart. */
export type GifFile = { mime: 'image/gif' | 'image/webp'; w: number; h: number; bytes: number; mark: string };

/** Heavier than this one cannot be sent: the other phone would have to get it too. */
export const GIF_MAX_BYTES = 10_000_000;

/** Whether what was picked can be a GIF at all, before all of it is read to see. */
export function mayMove(uri: string, mime?: string): boolean {
  return mime ? /^image\/(gif|webp)$/i.test(mime) : /\.(gif|webp)$/i.test(uri.split('?')[0]);
}

/** Null for a still picture, for anything else and for what cannot be read. */
export async function readGif(uri: string): Promise<GifFile | null> {
  try {
    const bytes = await readFileBytes(uri);
    const info = readGIFInfo(bytes) ?? readWebPAnimation(bytes);
    if (!info || info.frames < 2) return null;
    return { mime: info.format === 'gif' ? 'image/gif' : 'image/webp', w: info.width, h: info.height, bytes: bytes.length, mark: markOf(bytes) };
  } catch {
    return null;
  }
}

/** Its length and a few thousand of its bytes: enough to know the same file again without going through all of it. */
function markOf(bytes: Uint8Array): string {
  const step = Math.max(1, Math.floor(bytes.length / 4096));
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i += step) h = Math.imul(h ^ bytes[i], 0x01000193);
  return `${bytes.length}-${(h >>> 0).toString(36)}`;
}
