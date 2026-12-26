import CanvasKitInit from 'canvaskit-wasm';
import { checkFilter, type Checked, type Files } from '@/data/lens/check';
import { openWebLens, type WebLens } from '@/data/lens/run-web';

/** Skia, and what the app does with it. The Studio asks for this file only when a filter is made (stages/filter). */
export type LensEngine = {
  /** The same check that the app makes before it draws a filter of somebody else. */
  read(files: Files, recipe: string): Checked;
  /** Null where the browser has no card to draw with. */
  open(canvas: HTMLCanvasElement): WebLens | null;
};

export async function start(): Promise<LensEngine> {
  const ck = await CanvasKitInit({ locateFile: (file) => `/lens/${file}` });
  const compile = (sksl: string): string | null => {
    let said: string | null = null;
    const effect = ck.RuntimeEffect.Make(sksl, (e) => {
      said = e;
    });
    effect?.delete();
    return effect ? null : (said ?? '?');
  };
  return {
    read: (files, recipe) => checkFilter({ files, recipe, compile }),
    open: (canvas) => openWebLens(ck, canvas),
  };
}
