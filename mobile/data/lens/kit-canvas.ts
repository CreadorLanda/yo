import type { CanvasKit, GrDirectContext, Image, RuntimeEffect, Shader, Surface } from 'canvaskit-wasm';

import { BadShader, type Kit, type Size } from '@/data/lens/draw';

/** What a program is drawn with in a browser, in the Studio and in the tests. Without a `card` it is the processor that draws. */
export type CanvasTools = Kit<Image, Shader, RuntimeEffect> & {
  /** A picture to look at, from the bytes of a file. Null when it is none. */
  open: (bytes: Uint8Array) => Image | null;
};

export function canvasTools(ck: CanvasKit, card: GrDirectContext | null = null): CanvasTools {
  /** Surfaces of the size that was last asked for: a video asks for the same one thirty times a second. */
  const rest: Surface[] = [];
  const surfaceOf = ({ width, height }: Size): Surface => {
    const at = rest.findIndex((s) => s.width() === width && s.height() === height);
    const had = at >= 0 ? rest.splice(at, 1)[0] : null;
    const surface = had ?? (card ? ck.MakeRenderTarget(card, width, height) : ck.MakeSurface(width, height));
    if (!surface) throw new Error(`no surface of ${width} by ${height}`);
    return surface;
  };
  const withMips = new WeakMap<Image, Image>();
  const mipped = (image: Image): Image => {
    const had = withMips.get(image);
    if (had) return had;
    const made = image.makeCopyWithDefaultMipmaps();
    withMips.set(image, made);
    return made;
  };
  return {
    effect(sksl) {
      let said = '';
      const effect = ck.RuntimeEffect.Make(sksl, (e) => {
        said = e;
      });
      if (!effect) throw new BadShader(said);
      return effect;
    },
    asks: (effect) => Array.from({ length: effect.getUniformCount() }, (_, i) => effect.getUniformName(i)),
    shade: (effect, numbers, looks) => effect.makeShaderWithChildren(numbers, looks),
    look(image, { tile, small, place }) {
      const mode = { clamp: ck.TileMode.Clamp, repeat: ck.TileMode.Repeat, empty: ck.TileMode.Decal }[tile];
      const at = place ? [place.sx, 0, place.x, 0, place.sy, place.y, 0, 0, 1] : undefined;
      return (small ? mipped(image) : image).makeShaderOptions(mode, mode, ck.FilterMode.Linear, small ? ck.MipmapMode.Linear : ck.MipmapMode.None, at);
    },
    sizeOf: (image) => ({ width: image.width(), height: image.height() }),
    flat(shader, size) {
      const surface = surfaceOf(size);
      const paint = new ck.Paint();
      paint.setBlendMode(ck.BlendMode.Src);
      paint.setShader(shader);
      surface.getCanvas().drawPaint(paint);
      paint.delete();
      surface.flush();
      const image = surface.makeImageSnapshot();
      // Skia writes on a copy when a surface is drawn on again while its picture is in use.
      if (rest.length < 3) rest.push(surface);
      else surface.delete();
      return image;
    },
    drop(what) {
      const copy = withMips.get(what as Image);
      if (copy) {
        withMips.delete(what as Image);
        copy.delete();
      }
      if (!what.isDeleted()) what.delete();
    },
    open(bytes) {
      const image = ck.MakeImageFromEncoded(bytes);
      if (!image) return null;
      // The numbers of the file as they are: a table of colours must not be corrected on its way to the card.
      const info = { width: image.width(), height: image.height(), colorType: ck.ColorType.RGBA_8888, alphaType: ck.AlphaType.Premul, colorSpace: image.getColorSpace() };
      const points = image.readPixels(0, 0, info);
      info.colorSpace.delete();
      image.delete();
      return points ? ck.MakeImage({ ...info, colorSpace: ck.ColorSpace.SRGB }, points as Uint8Array, info.width * 4) : null;
    },
  };
}
