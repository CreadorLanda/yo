import { requireNativeModule, type EventSubscription } from 'expo-modules-core';
import { Platform } from 'react-native';

export type SharedFile = { uri: string; name: string; mimeType: string | null; size: number };
export type Shared = { files: SharedFile[]; text: string | null };

type SharedFilesModule = {
  take(): Promise<Shared | null>;
  clear(): Promise<void>;
  addListener(event: 'onShared', fn: () => void): EventSubscription;
};

/**
 * What another app shares with this one, Android only: an iPhone opens the app
 * with a file instead (see app/+native-intent.tsx).
 *
 * Optional on purpose: a build made before this module existed and the test
 * runner have no native side.
 */
let native: SharedFilesModule | null = null;
if (Platform.OS === 'android') {
  try {
    native = requireNativeModule<SharedFilesModule>('SharedFiles');
  } catch {
    native = null;
  }
}

/** What is waiting to be received, once. Null when nothing is. */
export async function takeShared(): Promise<Shared | null> {
  try {
    return (await native?.take()) ?? null;
  } catch {
    return null;
  }
}

/** Something was shared while the app was open. */
export function onShared(fn: () => void): () => void {
  const sub = native?.addListener('onShared', fn);
  return () => sub?.remove();
}

/** The copies are no longer needed. */
export async function clearShared(): Promise<void> {
  await native?.clear().catch(() => {});
}
