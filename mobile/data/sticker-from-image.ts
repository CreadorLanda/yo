import { ImageFormat, Skia } from '@shopify/react-native-skia';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { readFileBytes, writeTempFile } from './file-bytes';
import { DEFAULT_EDIT, type StickerEdit } from './sticker-edit';
import { fitUnderLimit, shrinkTarget } from './sticker-fit';
import { renderSticker } from './sticker-render';
import { validateSticker } from './sticker-format';

/**
 * Turn any picture from the gallery into a sticker the server accepts: a
 * 512x512 WebP of at most 100 KiB, the whole picture inside the square (never
 * cropped), transparent where the picture is or where it does not reach.
 *
 * Skia does the drawing and the encoding on both platforms. expo-image-
 * manipulator can only write WebP on Android, which is why the old path sent
 * PNG from iPhones.
 */

export type StickerPrepareFailure = 'unreadable' | 'too_large' | 'invalid';

export class StickerPrepareError extends Error {
  constructor(readonly reason: StickerPrepareFailure) {
    super(`sticker_${reason}`);
  }
}

export type PreparedSticker = { uri: string; bytes: Uint8Array; mime: 'image/webp' };

/**
 * Decode through the image manipulator first, always. It reads the formats the
 * gallery hands over (HEIC included), applies the EXIF orientation, so a
 * portrait photo is not drawn on its side, and brings a big picture down
 * before Skia decodes it, so a 12 MP photo is never held in memory whole. The
 * result is a PNG, which keeps transparency.
 *
 * `size` is the picture's own size when the caller knows it (the picker
 * reports it); without it nothing is shrunk, which is right for what the
 * editor produces, already screen-sized.
 */
async function decode(uri: string, size?: { width: number; height: number }) {
  try {
    const ctx = ImageManipulator.manipulate(uri);
    const target = size ? shrinkTarget(size.width, size.height) : null;
    if (target) ctx.resize(target);
    const rendered = await ctx.renderAsync();
    const saved = await rendered.saveAsync({ format: SaveFormat.PNG });
    return Skia.Image.MakeImageFromEncoded(Skia.Data.fromBytes(await readFileBytes(saved.uri)));
  } catch {
    // The manipulator could not open it. Skia may still read the original.
    return Skia.Image.MakeImageFromEncoded(Skia.Data.fromBytes(await readFileBytes(uri)));
  }
}

/** The picture as Skia holds it, for the editor's preview. The caller disposes it. */
export async function loadStickerSource(uri: string, size?: { width: number; height: number }) {
  const image = await decode(uri, size);
  if (!image) throw new StickerPrepareError('unreadable');
  return image;
}

export async function prepareStickerFromImage(
  uri: string,
  size?: { width: number; height: number },
  edit: StickerEdit = DEFAULT_EDIT,
): Promise<PreparedSticker> {
  let image: ReturnType<typeof Skia.Image.MakeImageFromEncoded> = null;
  try {
    image = await decode(uri, size);
  } catch {
    image = null;
  }
  if (!image) throw new StickerPrepareError('unreadable');

  try {
    // The same drawing the editor previews: the whole picture inside the
    // square unless the edit says otherwise, transparent where it is not.
    const snapshot = renderSticker(image, edit);
    if (!snapshot) throw new StickerPrepareError('invalid');
    try {
      // An encoder that cannot write WebP at all is not "too large": say what happened.
      const probe = snapshot.encodeToBytes(ImageFormat.WEBP, 90);
      if (!probe || probe.length === 0) throw new StickerPrepareError('invalid');
      const fit = fitUnderLimit((quality) => snapshot.encodeToBytes(ImageFormat.WEBP, quality));
      if (!fit.bytes) throw new StickerPrepareError('too_large');
      // The server checks the bytes again; this stops a bad file before the upload.
      if (!validateSticker(fit.bytes).ok) throw new StickerPrepareError('invalid');
      return { uri: await writeTempFile('sticker.webp', fit.bytes), bytes: fit.bytes, mime: 'image/webp' };
    } finally {
      snapshot.dispose();
    }
  } finally {
    // Skia images hold native memory the JS collector cannot see.
    image.dispose();
  }
}
