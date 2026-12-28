import type { AppleAudioConfiguration } from '@livekit/react-native';

/**
 * Where a call is heard. Headphones and Bluetooth come first, as on a phone, and
 * only somebody who asks for the speaker takes the sound out of them: a video or
 * group call used to go to the speaker with headphones on (#815).
 */
export type Output = 'bluetooth' | 'headset' | 'speaker' | 'earpiece';
const WORN: readonly Output[] = ['bluetooth', 'headset'];

/** Android: what is preferred, best first. The system follows it by itself when something is plugged in or taken out. */
export const preferred = (speaker: boolean): Output[] => [...WORN, ...(speaker ? (['speaker', 'earpiece'] as const) : (['earpiece', 'speaker'] as const))];

/** What the person has on, of what the phone says that there is. */
export const wornOf = (outputs: readonly string[]): Output | undefined => WORN.find((o) => outputs.includes(o));

/** Android: the one to use now. `asked`: the person pressed the button, and did not only join. */
export function outputFor(outputs: readonly string[], speaker: boolean, asked: boolean): Output | undefined {
  if (speaker && asked) return outputs.includes('speaker') ? 'speaker' : undefined;
  return preferred(speaker).find((o) => outputs.includes(o));
}

/**
 * iPhone: the system chooses among what there is, and is told only where the
 * sound goes when there is nothing worn. Forcing the speaker is another thing,
 * and takes it out of the headphones.
 */
export const appleSession = (speaker: boolean): AppleAudioConfiguration => ({
  audioCategory: 'playAndRecord',
  audioCategoryOptions: ['allowBluetooth', 'allowBluetoothA2DP', 'allowAirPlay', ...(speaker ? (['defaultToSpeaker'] as const) : [])],
  audioMode: speaker ? 'videoChat' : 'voiceChat',
});

/** What a press of the speaker button means. With headphones on, a call that began by itself is in them, whatever it says. */
export const pressSpeaker = (now: { speaker: boolean; asked: boolean }, worn: boolean): { speaker: boolean; asked: boolean } => ({
  speaker: worn && !now.asked ? true : !now.speaker,
  asked: true,
});
