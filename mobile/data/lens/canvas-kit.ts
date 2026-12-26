import type { CanvasKit } from 'canvaskit-wasm';

/** Only a browser draws with this one (`canvas-kit.web.ts`): a phone has Skia in its own code. */
export const canvasKit = (): Promise<CanvasKit> => Promise.reject(new Error('CanvasKit is for the browser'));
