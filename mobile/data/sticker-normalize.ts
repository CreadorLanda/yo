import { ImageFormat, Skia } from '@shopify/react-native-skia';

import { containRect, fitUnderLimit } from './sticker-fit';
import { MAX_STATIC_BYTES, MAX_TRAY_BYTES, STICKER_DIMENSION, TRAY_DIMENSION, readWebPInfo } from './sticker-format';

/**
 * Draw any still picture into the sticker square and encode it as WebP (#586).
 *
 * The whole picture, centred, never cropped or squashed, transparent where it
 * does not reach: the same rule as "create from a picture". Skia reads WebP,
 * PNG and JPEG itself, so imported files need no detour through the gallery
 * manipulator. Null when it cannot be decoded or will not fit the limit.
 */
function fitInto(bytes: Uint8Array, size: number, limit: number): Uint8Array | null {
  const image = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBytes(bytes));
  if (!image) return null;
  try {
    const surface = Skia.Surface.MakeOffscreen(size, size);
    if (!surface) return null;
    try {
      const canvas = surface.getCanvas();
      canvas.clear(Skia.Color('transparent'));
      const r = containRect(image.width(), image.height(), size);
      const paint = Skia.Paint();
      paint.setAntiAlias(true);
      canvas.drawImageRect(
        image,
        Skia.XYWHRect(0, 0, image.width(), image.height()),
        Skia.XYWHRect(r.x, r.y, r.width, r.height),
        paint,
      );
      const snapshot = surface.makeImageSnapshot();
      try {
        const fit = fitUnderLimit((q) => snapshot.encodeToBytes(ImageFormat.WEBP, q), limit);
        // The server reads the bytes again; do not send what it will refuse.
        if (!fit.bytes || !readWebPInfo(fit.bytes)) return null;
        return fit.bytes;
      } finally {
        snapshot.dispose();
      }
    } finally {
      surface.dispose();
    }
  } finally {
    image.dispose();
  }
}

export const fitSticker = (bytes: Uint8Array) => fitInto(bytes, STICKER_DIMENSION, MAX_STATIC_BYTES);
export const fitTray = (bytes: Uint8Array) => fitInto(bytes, TRAY_DIMENSION, MAX_TRAY_BYTES);
