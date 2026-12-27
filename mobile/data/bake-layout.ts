import { File, Paths } from 'expo-file-system';
import { ClipOp, ImageFormat, Skia, TileMode, type SkImage } from '@shopify/react-native-skia';

import { bakeWear } from '@/data/lens/bake';
import type { Wear } from '@/data/lens/look';
import { asJpeg } from '@/data/photo-file';
import { coverFit } from '@/data/blur-geometry';
import { BACKDROP_BLUR, BACKDROP_SHADE, clipToCanvas, resolveLayout, type LayoutItem, type Size, type StoryLayout } from '@/data/story-layout';

async function open(uri: string): Promise<SkImage> {
  const image = Skia.Image.MakeImageFromEncoded(await Skia.Data.fromURI(uri));
  if (!image) throw new Error('layout: photo could not be decoded');
  return image;
}

/**
 * Write several photos, or one shrunk over its own blur, into one picture.
 *
 * Done on the phone: only photos, so there is nothing a server is needed
 * for. A story with a video in it is put together by the server instead
 * (`story-render`), from the same places; here it is drawn from the `still`
 * of each video, to be shown before that. `videoWear` is what the videos wear,
 * which is nothing on a phone that cannot put a filter on one.
 */
export async function bakeLayout(
  input: { layout: StoryLayout; items: readonly LayoutItem[]; tiny?: string | null; wear: Wear; videoWear?: Wear },
  canvas: Size,
): Promise<string> {
  const { layout, items, wear } = input;
  /** Each one wears the filter by itself, as it does on the screen. */
  const worn = async (uri: string, of?: LayoutItem) => {
    const on = of?.kind === 'video' ? input.videoWear : wear;
    return (on && (await bakeWear(uri, on))?.uri) ?? uri;
  };
  const surface = Skia.Surface.MakeOffscreen(canvas.width, canvas.height);
  if (!surface) throw new Error('layout: no surface');
  try {
    const out = surface.getCanvas();
    if (layout.backdrop === 'blur' && input.tiny) {
      const back = await open(await worn(input.tiny, items[0]));
      const fit = coverFit({ width: back.width(), height: back.height() }, canvas);
      const paint = Skia.Paint();
      const sigma = BACKDROP_BLUR * canvas.width;
      paint.setImageFilter(Skia.ImageFilter.MakeBlur(sigma, sigma, TileMode.Clamp, null));
      out.drawImageRectCubic(
        back,
        Skia.XYWHRect(0, 0, back.width(), back.height()),
        Skia.XYWHRect(fit.x, fit.y, back.width() * fit.scale, back.height() * fit.scale),
        1 / 3,
        1 / 3,
        paint,
      );
      out.drawColor(Skia.Color(`rgba(0,0,0,${BACKDROP_SHADE})`));
      back.dispose();
    } else {
      out.drawColor(Skia.Color(layout.backdrop === 'blur' ? '#000000' : layout.backdrop));
    }

    const by = new Map(items.map((it) => [it.key, it]));
    for (const whole of resolveLayout(layout, items, canvas)) {
      const item = by.get(whole.key);
      if (!item) continue;
      const p = clipToCanvas(whole, canvas);
      // Brought to the size it is drawn at first: the system shrinks a photo
      // better than one pass of the drawing would, and twelve megapixels each
      // are not held at once.
      const file = await asJpeg(item.still ?? item.uri, Math.ceil(Math.max(p.w / p.crop.w, p.h / p.crop.h)));
      const image = await open(await worn(file.uri, item));
      const paint = Skia.Paint();
      paint.setAntiAlias(true);
      const box = Skia.XYWHRect(-p.w / 2, -p.h / 2, p.w, p.h);
      out.save();
      out.translate(p.cx, p.cy);
      out.rotate(p.rotation, 0, 0);
      out.clipRRect(Skia.RRectXY(box, p.radius, p.radius), ClipOp.Intersect, true);
      out.drawImageRectCubic(
        image,
        Skia.XYWHRect(p.crop.x * image.width(), p.crop.y * image.height(), p.crop.w * image.width(), p.crop.h * image.height()),
        box,
        1 / 3,
        1 / 3,
        paint,
      );
      out.restore();
      image.dispose();
    }

    const shot = surface.makeImageSnapshot();
    const bytes = shot.encodeToBytes(ImageFormat.JPEG, 92);
    shot.dispose();
    const file = new File(Paths.cache, `layout-${Date.now()}.jpg`);
    file.create({ overwrite: true });
    file.write(bytes);
    return file.uri;
  } finally {
    surface.dispose();
  }
}
