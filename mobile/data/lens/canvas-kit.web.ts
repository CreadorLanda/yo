import type { CanvasKit } from 'canvaskit-wasm';
import { Asset } from 'expo-asset';

/**
 * Skia in the browser. It weighs almost 3 MB on the way, so it comes only when
 * somebody first asks for a filter, and then stays.
 */
let coming: Promise<CanvasKit> | null = null;

export function canvasKit(): Promise<CanvasKit> {
  coming ??= (async () => {
    const { default: open } = await import('canvaskit-wasm');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { uri } = Asset.fromModule(require('canvaskit-wasm/bin/canvaskit.wasm') as number);
    return open({ locateFile: () => uri });
  })();
  // A bad network is not the end of it: it is asked for again the next time.
  coming.catch(() => (coming = null));
  return coming;
}
