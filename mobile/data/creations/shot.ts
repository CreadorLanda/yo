import { Platform } from 'react-native';
import { captureScreen, releaseCapture } from 'react-native-view-shot';

/**
 * A picture of the screen, taken when somebody goes to comment on what they
 * test. It stays on the phone, covered, until they have looked at it and say
 * that it goes. A browser gives no picture of a page inside a page.
 */
let held: { of: string; uri: string } | null = null;

export async function takeShot(of: string): Promise<void> {
  dropShot();
  if (Platform.OS === 'web') return;
  try {
    const file = await captureScreen({ format: 'jpg', quality: 0.8, result: 'tmpfile' });
    held = { of, uri: file.startsWith('/') ? `file://${file}` : file };
  } catch {
    // Without one, there is still the comment, and a picture that they choose.
  }
}

export const shotOf = (of: string): string | null => (held?.of === of ? held.uri : null);

export function dropShot(): void {
  // A browser never took one.
  if (held && Platform.OS !== 'web') releaseCapture(held.uri);
  held = null;
}
