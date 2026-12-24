/** `blankMp4Tags` on a file of the phone. */
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { blankMp4Tags } from '@/data/mp4-tags';

function blank(uri: string, write: boolean): number {
  const handle = new File(uri).open();
  try {
    return blankMp4Tags({
      size: handle.size ?? 0,
      read: (at, length) => {
        handle.offset = at;
        return handle.readBytes(length);
      },
      write: (at, bytes) => {
        if (!write) return;
        handle.offset = at;
        handle.writeBytes(bytes);
      },
    });
  } finally {
    handle.close();
  }
}

/** For a file the app made. Another kind of file, or one that cannot be written, stays as it is. */
export function untag(uri: string): void {
  if (Platform.OS === 'web') return;
  try {
    blank(uri, true);
  } catch {
    /* it is sent as it is */
  }
}

/** For a file that may be the person's own: that one is left alone, and a clean copy is returned. */
export function untagged(uri: string): string {
  if (Platform.OS === 'web') return uri;
  try {
    if (blank(uri, false) === 0) return uri;
    const source = new File(uri);
    const copy = new File(Paths.cache, `untagged-${Date.now()}-${source.name}`);
    source.copy(copy);
    blank(copy.uri, true);
    return copy.uri;
  } catch {
    return uri;
  }
}
