import type { HybridObject } from 'react-native-nitro-modules';
import type { CameraOutput } from 'react-native-vision-camera';

/** Makes an output for VisionCamera that draws what a lens wears, to be shown by a `LensView` of the same key. */
export interface LensCamera extends HybridObject<{ ios: 'swift'; android: 'kotlin' }> {
  output(key: string): CameraOutput;
}
