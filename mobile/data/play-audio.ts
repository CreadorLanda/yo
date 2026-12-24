import { AndroidAudioTypePresets, AudioSession, registerGlobals } from '@livekit/react-native';
import type { Track } from 'livekit-client';

// WebRTC needs its globals before a room is made. Registering twice is
// harmless, and this file may load before the call runner does.
registerGlobals();

/** Route the table's sound to the speaker: people look at it, not hold it. */
export async function startTableAudio(): Promise<void> {
  await AudioSession.configureAudio({
    android: {
      preferredOutputList: ['bluetooth', 'headset', 'speaker'],
      audioTypeOptions: AndroidAudioTypePresets.communication,
    },
    ios: { defaultOutput: 'speaker' },
  }).catch(() => {});
  await AudioSession.startAudioSession();
}

export async function stopTableAudio(): Promise<void> {
  await AudioSession.stopAudioSession();
}

/** WebRTC plays remote sound by itself on a phone. */
export function playRemoteAudio(_track: Track): void {}
export function stopRemoteAudio(_track: Track): void {}
