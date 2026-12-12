import { File, Paths } from 'expo-file-system';
import {
  ClipOp,
  ImageFormat,
  PathOp,
  Skia,
  StrokeCap,
  StrokeJoin,
  TileMode,
  type SkPath,
} from '@shopify/react-native-skia';

import { blurSigma, screenToImageMatrix, type Size } from '@/data/blur-geometry';
import { strokePath, type StoryStroke } from '@/data/story-drawing';

/**
 * The area the blur strokes cover, as one filled shape in screen pixels: each
 * stroke's line turned into its outline at the brush width, all of them
 * unioned so overlaps don't cancel out. `frame` is what stroke fractions are
 * fractions of (the window).
 */
export function blurClipPath(strokes: readonly StoryStroke[], frame: Size): SkPath | null {
  let area: SkPath | null = null;
  for (const s of strokes) {
    if (!s.blur) continue;
    const line = Skia.Path.MakeFromSVGString(strokePath(s, frame.width, frame.height));
    if (!line) continue;
    const outline = line.stroke({
      width: Math.max(1, s.width * frame.width),
      cap: StrokeCap.Round,
      join: StrokeJoin.Round,
    });
    if (!outline) continue;
    if (!area) area = outline;
    else area = Skia.Path.MakeFromOp(area, outline, PathOp.Union) ?? area;
  }
  return area;
}

/**
 * Write the blur strokes into the photo (#559).
 *
 * Done to the file, like the filter, because a blur that is a layer over the
 * picture hides nothing: the original would still be uploaded and anyone with
 * the file would see what was painted over. `stage` is the box the photo was
 * shown `cover` in while painting.
 */
export async function bakeBlur(
  uri: string,
  strokes: readonly StoryStroke[],
  frame: Size,
  stage: Size,
): Promise<string> {
  if (!strokes.some((s) => s.blur)) return uri;

  const data = await Skia.Data.fromURI(uri);
  const image = Skia.Image.MakeImageFromEncoded(data);
  // Refusing beats publishing a photo the person believes is blurred and
  // isn't: the caller stops the upload on this error.
  if (!image) throw new Error('blur: photo could not be decoded');

  try {
    const size = { width: image.width(), height: image.height() };
    const area = blurClipPath(strokes, frame);
    if (!area) return uri;
    area.transform(screenToImageMatrix(size, stage));

    const surface = Skia.Surface.MakeOffscreen(size.width, size.height);
    if (!surface) throw new Error('blur: no surface');
    const canvas = surface.getCanvas();
    canvas.drawImage(image, 0, 0);
    canvas.save();
    canvas.clipPath(area, ClipOp.Intersect, true);
    const paint = Skia.Paint();
    const sigma = blurSigma(size.width);
    paint.setImageFilter(Skia.ImageFilter.MakeBlur(sigma, sigma, TileMode.Clamp, null));
    canvas.drawImage(image, 0, 0, paint);
    canvas.restore();

    const out = surface.makeImageSnapshot();
    const bytes = out.encodeToBytes(ImageFormat.JPEG, 92);
    out.dispose();
    surface.dispose();

    const file = new File(Paths.cache, `blurred-${Date.now()}.jpg`);
    file.create({ overwrite: true });
    file.write(bytes);
    return file.uri;
  } finally {
    image.dispose();
  }
}
