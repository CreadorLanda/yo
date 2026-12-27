import { AppState } from 'react-native';

import { connectRealtime, type RealtimeEvent } from '@/data/api/messages';
import { keepRealtimeWith, type AppStateSource } from '@/data/realtime-keeper';

/**
 * A realtime socket that stays up while the caller wants it: reconnects on
 * its own, starts over after the app was in the background, and calls
 * `onReconnect` so the screen can fetch what it missed. Returns a stop
 * function for the effect's cleanup. See [realtime-keeper].
 */
export function keepRealtime(
  onEvent: (ev: RealtimeEvent) => void,
  onReconnect?: () => void,
  onFirstOpen?: () => void,
): () => void {
  return keepRealtimeWith<RealtimeEvent>(
    {
      open: (handle, onClose) => connectRealtime(handle, onClose),
      appState: AppState as unknown as AppStateSource,
    },
    onEvent,
    onReconnect,
    onFirstOpen,
  );
}
