/**
 * One photo, one recording, one position. The app asks the person each time, and a
 * mod never has the camera, the microphone or the place: only what they gave it.
 */
import { ask } from './runtime/app';

export const camera = {
  /** Null when the person gives none. `src` goes in `<Image>`, and lasts while the mod is open. */
  photo: (): Promise<{ src: string; width: number; height: number } | null> => ask('camera.photo'),
};
export const mic = {
  /** `src` goes in `sound()`. */
  record: (options: { seconds?: number } = {}): Promise<{ src: string; seconds: number } | null> => ask('mic.record', options),
};
export const location = {
  now: (): Promise<{ latitude: number; longitude: number; /** In metres. */ accuracy: number } | null> => ask('location.now'),
};
