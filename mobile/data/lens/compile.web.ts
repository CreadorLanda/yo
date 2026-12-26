import { canvasKit } from '@/data/lens/canvas-kit';

/** The same as `compile.ts`, with the Skia of the browser. */
export async function compiler(): Promise<(sksl: string) => string | null> {
  const ck = await canvasKit();
  return (sksl) => {
    let said: string | null = null;
    const effect = ck.RuntimeEffect.Make(sksl, (e) => {
      said = e;
    });
    if (!effect) return said ?? 'it does not compile';
    effect.delete();
    return null;
  };
}
