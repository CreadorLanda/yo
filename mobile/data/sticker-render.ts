import {
  PaintStyle,
  Skia,
  StrokeJoin,
  matchFont,
  type SkCanvas,
  type SkImage,
} from '@shopify/react-native-skia';
import { Platform } from 'react-native';

import { MAX_ZOOM, drawnSize, type StickerEdit } from './sticker-edit';
import { STICKER_DIMENSION } from './sticker-format';

/**
 * Draws a picture and its edits onto the 512x512 sticker canvas.
 *
 * One function for the editor's preview and for the file that is saved, so what
 * the person sees is what is sent. The arithmetic (size, pan limits, outline
 * inset) is in sticker-edit.ts, tested; this only paints it.
 */

const SIZE = STICKER_DIMENSION;

/** A colour matrix that keeps the shape (alpha) and paints it one flat colour. */
function solidMatrix(hex: string): number[] {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  return [0, 0, 0, 0, r, 0, 0, 0, 0, g, 0, 0, 0, 0, b, 0, 0, 0, 1, 0];
}

function drawOutline(canvas: SkCanvas, image: SkImage, w: number, h: number, edit: StickerEdit) {
  if (!edit.outline) return;
  const { color, width } = edit.outline;
  const paint = Skia.Paint();
  // Flatten the picture to one colour, then grow that shape: the grown edge
  // shows around the picture once the picture itself is drawn on top.
  const flat = Skia.ImageFilter.MakeColorFilter(Skia.ColorFilter.MakeMatrix(solidMatrix(color)), null);
  paint.setImageFilter(Skia.ImageFilter.MakeCompose(Skia.ImageFilter.MakeDilate(width, width, null), flat));
  canvas.drawImageRect(
    image,
    Skia.XYWHRect(0, 0, image.width(), image.height()),
    Skia.XYWHRect(-w / 2, -h / 2, w, h),
    paint,
  );
}

function drawText(canvas: SkCanvas, edit: StickerEdit) {
  if (!edit.text) return;
  const { value, color, y } = edit.text;
  // As large as fits in 90% of the width, never past 96 px.
  let size = 96;
  let font = matchFont({ fontFamily: Platform.select({ ios: 'Helvetica', default: 'sans-serif' }), fontSize: size, fontWeight: 'bold' });
  while (size > 16 && font.measureText(value).width > SIZE * 0.9) {
    size -= 4;
    font = matchFont({ fontFamily: Platform.select({ ios: 'Helvetica', default: 'sans-serif' }), fontSize: size, fontWeight: 'bold' });
  }
  const width = font.measureText(value).width;
  const x = (SIZE - width) / 2;
  const baseline = SIZE * y + size * 0.35;
  // A dark or light rim, whichever the text is not, so it reads on any picture.
  const n = parseInt(color.slice(1), 16);
  const luma = 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
  const rim = Skia.Paint();
  rim.setAntiAlias(true);
  rim.setStyle(PaintStyle.Stroke);
  rim.setStrokeWidth(Math.max(4, size / 8));
  rim.setStrokeJoin(StrokeJoin.Round);
  rim.setColor(Skia.Color(luma < 110 ? '#FFFFFF' : '#000000'));
  canvas.drawText(value, x, baseline, rim, font);
  const fill = Skia.Paint();
  fill.setAntiAlias(true);
  fill.setColor(Skia.Color(color));
  canvas.drawText(value, x, baseline, fill, font);
}

/** The edited sticker as a 512x512 image. The caller disposes it. */
export function renderSticker(image: SkImage, edit: StickerEdit): SkImage | null {
  const surface = Skia.Surface.MakeOffscreen(SIZE, SIZE);
  if (!surface) return null;
  try {
    const canvas = surface.getCanvas();
    canvas.clear(Skia.Color('transparent'));

    const drawn = drawnSize(image.width(), image.height(), edit);
    const turned = edit.rotation === 90 || edit.rotation === 270;
    // Scale from the rotated side that drawnSize measured.
    const scale = drawn.width / (turned ? image.height() : image.width());
    const w = image.width() * scale;
    const h = image.height() * scale;

    canvas.save();
    canvas.translate(SIZE / 2 + edit.panX * SIZE, SIZE / 2 + edit.panY * SIZE);
    canvas.rotate(edit.rotation, 0, 0);
    drawOutline(canvas, image, w, h, edit);
    const paint = Skia.Paint();
    paint.setAntiAlias(true);
    canvas.drawImageRect(
      image,
      Skia.XYWHRect(0, 0, image.width(), image.height()),
      Skia.XYWHRect(-w / 2, -h / 2, w, h),
      paint,
    );
    canvas.restore();

    drawText(canvas, edit);
    // A copy in ordinary memory, not a GPU texture of the offscreen surface: it
    // outlives the surface and an on-screen Canvas can draw it (a texture image
    // from another surface can come out blank there).
    const texture = surface.makeImageSnapshot();
    const plain = texture.makeNonTextureImage();
    texture.dispose();
    return plain;
  } finally {
    surface.dispose();
  }
}

export { MAX_ZOOM };
