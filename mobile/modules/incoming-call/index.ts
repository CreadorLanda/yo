import { requireNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

type IncomingCallModule = {
  cancel(chatId: string): void;
  ensureChannel(): void;
  canUseFullScreenIntent(): boolean;
  openFullScreenIntentSettings(): boolean;
};

/**
 * The native ringing, Android only.
 *
 * Optional on purpose: a build made before this module existed, iOS, and the
 * test runner all have no native side, and none of them should fail for it.
 */
let native: IncomingCallModule | null = null;
if (Platform.OS === 'android') {
  try {
    native = requireNativeModule<IncomingCallModule>('IncomingCall');
  } catch {
    native = null;
  }
}

/** Stop the ring for this conversation: the call was answered, declined or ended. */
export function cancelIncomingCallRing(chatId: string): void {
  try {
    native?.cancel(chatId);
  } catch {
    // a ring that cannot be cancelled times out by itself after 45 s
  }
}

/** Create the "Incoming calls" channel, so the first call already rings as one. */
export function ensureIncomingCallChannel(): void {
  try {
    native?.ensureChannel();
  } catch {
    // without it the call still arrives, with the default sound
  }
}

/** False when Android 14+ has the full-screen call screen switched off for this app. */
export function canUseFullScreenCallScreen(): boolean {
  try {
    return native?.canUseFullScreenIntent() ?? true;
  } catch {
    return true;
  }
}

export function openFullScreenCallSettings(): boolean {
  try {
    return native?.openFullScreenIntentSettings() ?? false;
  } catch {
    return false;
  }
}
