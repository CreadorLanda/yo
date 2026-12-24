import { createAudioPlayer, type AudioPlayer } from 'expo-audio';

import { getActiveLive } from '@/data/active-live';
import { setAppAudioMode } from '@/data/audio-mode';
import { isInCall } from '@/data/incoming-call';

/**
 * The sounds of the lane, all ours: worked out from the same collisions the
 * game computes (scripts are not shipped), none of them a recording.
 *
 * On iPhone they follow the silent switch; Android has no such thing for media,
 * and there they play at its volume. Whatever music is on goes on under them. In a call or on a live the lane is quiet: they
 * share one audio session, and people are talking.
 */
const FILES = {
  roll: require('@/assets/sounds/bowling-roll.m4a'),
  gutter: require('@/assets/sounds/bowling-gutter.m4a'),
  few: require('@/assets/sounds/bowling-few.m4a'),
  many: require('@/assets/sounds/bowling-many.m4a'),
  all: require('@/assets/sounds/bowling-all.m4a'),
  strike: require('@/assets/sounds/bowling-strike.m4a'),
} as const;
export type BowlingSound = keyof typeof FILES;

/** What the pins sound like, from how many fall. */
export const crash = (pins: number): BowlingSound => (pins <= 3 ? 'few' : pins < 9 ? 'many' : 'all');

export interface BowlingSounds {
  play: (name: BowlingSound) => void;
  stop: (name: BowlingSound) => void;
  close: () => void;
}

/** Opened with the lane, so that the first throw does not wait for a file. */
export function openSounds(): BowlingSounds {
  const players: Partial<Record<BowlingSound, AudioPlayer>> = {};
  const quietly = (work: () => unknown) => {
    // No sound is still a game.
    try {
      const wait = work();
      if (wait instanceof Promise) wait.catch(() => {});
    } catch {
      /* the player is gone */
    }
  };
  quietly(() => setAppAudioMode({ playsInSilentMode: false, allowsRecording: false, interruptionMode: 'mixWithOthers' }));
  for (const name of Object.keys(FILES) as BowlingSound[]) {
    quietly(() => {
      players[name] = createAudioPlayer(FILES[name]);
    });
  }
  return {
    play: (name) => {
      if (getActiveLive() || isInCall()) return;
      quietly(() => players[name]?.seekTo(0));
      quietly(() => players[name]?.play());
    },
    stop: (name) => quietly(() => players[name]?.pause()),
    close: () => {
      Object.values(players).forEach((p) => quietly(() => p.remove()));
      // As the chat underneath asked for it, to hear its voice messages.
      quietly(() => setAppAudioMode({ playsInSilentMode: true }));
    },
  };
}
