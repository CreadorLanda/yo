import type { RefObject } from 'react';
import type { View } from 'react-native';

type Web = { captureRef: (node: unknown, how: object) => Promise<string> };

/** A browser has no handles for its views, and the library asks for one before it gets to the half of it that draws. */
export async function drawView(ref: RefObject<View | null>, { format, width, height }: { format: 'png' | 'jpg'; width: number; height: number }): Promise<string> {
  if (!ref.current) throw new Error('nothing to draw');
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- it comes with no types, and only a browser has it
  const { default: web } = require('react-native-view-shot/src/RNViewShot.web') as { default: Web };
  return web.captureRef(ref.current, { format: format === 'jpg' ? 'jpeg' : 'png', quality: 0.86, result: 'base64', width, height });
}
