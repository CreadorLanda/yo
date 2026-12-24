import { setAudioModeAsync, type AudioMode } from 'expo-audio';

import { getActiveLive } from '@/data/active-live';
import { isInCall } from '@/data/incoming-call';

/**
 * Set how this phone plays and records, without cutting off a call or a live.
 *
 * They share one audio session with the rest of the app. On an iPhone, asking for
 * plain playback (opening a chat does) takes the microphone away from whoever is
 * talking in a call or on the air. Both already play in silent mode, so while one
 * is on only a request to record goes through.
 */
export async function setAppAudioMode(mode: Partial<AudioMode>): Promise<void> {
  if (!mode.allowsRecording && (getActiveLive() || isInCall())) return;
  await setAudioModeAsync(mode);
}
