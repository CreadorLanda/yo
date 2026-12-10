import { ImageFormat, Skia } from '@shopify/react-native-skia';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { readFileBytes, writeTempFile } from './file-bytes';
import { containRect, fitUnderLimit, shrinkTarget } from './sticker-fit';
import { STICKER_DIMENSION, validateSticker } from './sticker-format';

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

export async function prepareStickerFromImage(
  uri: string,
  size?: { width: number; height: number },
): Promise<PreparedSticker> {
  let image: ReturnType<typeof Skia.Image.MakeImageFromEncoded> = null;
  try {
    image = await decode(uri, size);
  } catch {
    image = null;
  }
  if (!image) throw new StickerPrepareError('unreadable');

  try {
    const surface = Skia.Surface.MakeOffscreen(STICKER_DIMENSION, STICKER_DIMENSION);
    // The picture decoded; the canvas did not. That is not the picture's fault.
    if (!surface) throw new StickerPrepareError('invalid');
    try {
      const canvas = surface.getCanvas();
      canvas.clear(Skia.Color('transparent'));
      const to = containRect(image.width(), image.height());
      const paint = Skia.Paint();
      paint.setAntiAlias(true);
      canvas.drawImageRect(
        image,
        Skia.XYWHRect(0, 0, image.width(), image.height()),
        Skia.XYWHRect(to.x, to.y, to.width, to.height),
        paint,
      );
      const snapshot = surface.makeImageSnapshot();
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
      surface.dispose();
    }
  } finally {
    // Skia images hold native memory the JS collector cannot see.
    image.dispose();
  }
}
