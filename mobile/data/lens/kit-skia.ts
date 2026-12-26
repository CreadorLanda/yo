import type { Skia as SkiaApi, SkImage, SkRuntimeEffect, SkShader } from '@shopify/react-native-skia';

import { BadShader, type Kit } from '@/data/lens/draw';

/**
 * What a program is drawn with where JavaScript draws on a phone: the small
 * pictures of the strip of filters, and a photo when our module is not in the
 * app. `Skia` is handed over, so that this file can be tried without a phone.
 */
export type SkiaTools = Kit<SkImage, SkShader, SkRuntimeEffect> & {
  /** From the address of a file on the phone. Null when it is no picture. */
  open: (uri: string) => Promise<SkImage | null>;
};

// The numbers of Skia's own lists: importing them would bring its native side along.
const TILE = { clamp: 0, repeat: 1, empty: 3 } as const;
const LINEAR = 1;
const MIPMAP = { none: 0, linear: 2 } as const;
const BLEND_SRC = 1;

export function skiaTools(Skia: typeof SkiaApi): SkiaTools {
  return {
    effect(sksl) {
      let effect: SkRuntimeEffect | null = null;
      let said = '';
      try {
        // On a phone it throws, and in a browser it answers with nothing.
        effect = Skia.RuntimeEffect.Make(sksl);
      } catch (e) {
        said = e instanceof Error ? e.message : String(e);
      }
      if (!effect) throw new BadShader(said);
      return effect;
    },
    asks: (effect) => Array.from({ length: effect.getUniformCount() }, (_, i) => effect.getUniformName(i)),
    shade: (effect, numbers, looks) => effect.makeShaderWithChildren(numbers, looks),
    look(image, { tile, small, place }) {
      const at = place ? Skia.Matrix([place.sx, 0, place.x, 0, place.sy, place.y, 0, 0, 1]) : undefined;
      return image.makeShaderOptions(TILE[tile], TILE[tile], LINEAR, small ? MIPMAP.linear : MIPMAP.none, at);
    },
    sizeOf: (image) => ({ width: image.width(), height: image.height() }),
    flat(shader, { width, height }) {
      const surface = Skia.Surface.MakeOffscreen(width, height);
      if (!surface) throw new Error(`no surface of ${width} by ${height}`);
      const paint = Skia.Paint();
      paint.setBlendMode(BLEND_SRC);
      paint.setShader(shader);
      surface.getCanvas().drawPaint(paint);
      surface.flush();
      const image = surface.makeImageSnapshot();
      paint.dispose();
      surface.dispose();
      return image;
    },
    drop: (what) => what.dispose(),
    async open(uri) {
      const data = await Skia.Data.fromURI(uri);
      return Skia.Image.MakeImageFromEncoded(data);
    },
  };
}
