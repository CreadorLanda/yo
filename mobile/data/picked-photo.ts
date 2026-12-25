import { deleteTempFile } from '@/data/file-bytes';
import { GIF_MAX_BYTES, mayMove, readGif, type GifFile } from '@/data/gif/read-gif';
import { savedAs } from '@/data/photo-file';

export class GifTooBig extends Error {
  constructor() {
    super('gif_too_big');
  }
}

type Picked = { uri: string; type?: string | null; width: number; height: number; mimeType?: string; fileSize?: number };

/** Where the library leaves the copy it hands over. */
const COPY = /^file:.*\/ImagePicker\//;

/**
 * What came from the photo library, ready to be sent.
 *
 * The library is asked for the file as it is: made to compress it, an Android
 * phone hands over a GIF as one still picture. So photos are made lighter
 * here, and a GIF is left alone and says that it is one.
 *
 * A photo that cannot be written again is refused: the file it came in says
 * where it was taken, and may be one that only an iPhone opens.
 */
export async function preparePicked<T extends Picked>(asset: T): Promise<T & { gif?: GifFile }> {
  if (asset.type === 'video') return asset;
  if (mayMove(asset.uri, asset.mimeType)) {
    if (/gif/i.test(asset.mimeType ?? asset.uri) && (asset.fileSize ?? 0) > GIF_MAX_BYTES) throw new GifTooBig();
    const gif = await readGif(asset.uri);
    if (gif && gif.bytes > GIF_MAX_BYTES) throw new GifTooBig();
    if (gif) return { ...asset, width: gif.w, height: gif.h, mimeType: gif.mime, gif };
  }
  // A JPEG has no way to be see-through.
  const kind = /webp/i.test(asset.mimeType ?? asset.uri) ? 'webp' : /png|gif/i.test(asset.mimeType ?? asset.uri) ? 'png' : 'jpeg';
  const lighter = await savedAs(asset.uri, kind, 0.8).catch(() => null);
  if (!lighter) throw new Error('photo_unreadable');
  if (COPY.test(asset.uri)) deleteTempFile(asset.uri);
  return { ...asset, ...lighter, mimeType: `image/${kind}` };
}
