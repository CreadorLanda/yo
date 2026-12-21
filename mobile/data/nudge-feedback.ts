import { createAudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';

/**
 * The buzz and the sound of a nudge (#126).
 *
 * The sound is ours: two short rattles, synthesised for ZwoSocial, not a
 * sample of anyone else's. It follows the phone's silent switch (no
 * `playsInSilentMode`): someone who silenced their phone gets the buzz and
 * the shake, not a noise in a meeting.
 */
const NUDGE_SOUND = require('@/assets/sounds/nudge.wav');

export function playNudgeFeedback({ sound = true }: { sound?: boolean } = {}): void {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
  setTimeout(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
  }, 270);
  if (!sound) return;
  try {
    const player = createAudioPlayer(NUDGE_SOUND);
    player.play();
    // Released once it has had time to finish; the sound is half a second.
    setTimeout(() => {
      try {
        player.remove();
      } catch {
        /* already gone */
      }
    }, 1500);
  } catch {
    // No sound is still a nudge: the buzz and the shake carry it.
  }
}
