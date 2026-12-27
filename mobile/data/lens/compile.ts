import { Skia } from '@shopify/react-native-skia';

/**
 * What the compiler of this phone says of a shader, or null when it is right. A
 * filter was compiled before it was let into the gallery, but by another version
 * of the compiler, and by somebody else.
 */
export async function compiler(): Promise<(sksl: string) => string | null> {
  return (sksl) => {
    try {
      const effect = Skia.RuntimeEffect.Make(sksl);
      if (!effect) return 'it does not compile';
      effect.dispose();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : String(e);
    }
  };
}
