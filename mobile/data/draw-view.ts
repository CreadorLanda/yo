import type { RefObject } from 'react';
import type { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

/** What a view shows now, as a picture of this size, in base64. */
export const drawView = (ref: RefObject<View | null>, { format, width, height }: { format: 'png' | 'jpg'; width: number; height: number }): Promise<string> =>
  captureRef(ref, { format, quality: 0.86, result: 'base64', width, height });
