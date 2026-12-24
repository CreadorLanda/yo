import { requireNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

export type LibrarySong = { uri: string; title: string; artist: string };

type MusicLibraryModule = {
  /** Null when the person backs out. Rejects with `ERR_MUSIC_*`. */
  pick(): Promise<LibrarySong | null>;
};

/**
 * The iPhone's own music library.
 *
 * Optional on purpose, like the other local modules: an app installed before
 * it existed, Android and the test runner have no native side.
 */
let native: MusicLibraryModule | null = null;
if (Platform.OS === 'ios') {
  try {
    native = requireNativeModule<MusicLibraryModule>('MusicLibrary');
  } catch {
    native = null;
  }
}

export const musicLibraryAvailable = native != null;

export async function pickFromMusicLibrary(): Promise<LibrarySong | null> {
  return native ? native.pick() : null;
}
