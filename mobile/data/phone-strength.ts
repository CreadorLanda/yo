import * as Device from 'expo-device';
import { Platform } from 'react-native';

/**
 * How much this phone may be asked for. Whatever only decorates gives way first: a phone that is old, or short of memory, keeps
 * its strength for what the person is doing.
 */
export type PhoneStrength = 'weak' | 'middle' | 'strong';

const GB = 1024 ** 3;

type Known = { os: string; model?: string | null; memory?: number | null; year?: number | null };

export function strengthOf({ os, model, memory, year }: Known): PhoneStrength {
  if (os === 'ios') {
    // "iPhone9,2" is the 7 Plus. Up to the X (10) they are of 2017 or before; an iPad has another count.
    const made = Number(/^iPhone(\d+),/.exec(model ?? '')?.[1] ?? NaN);
    if (made) return made < 9 ? 'weak' : made < 11 ? 'middle' : 'strong';
    return (memory ?? 4 * GB) < 2.5 * GB ? 'middle' : 'strong';
  }
  if (os !== 'android') return 'strong';
  // A phone sold with 3 GB says a little less, and one with 4 says some 3.6.
  if (memory && memory < 3.1 * GB) return 'weak';
  if (memory && memory < 4.2 * GB) return 'middle';
  return year && year < 2017 ? 'middle' : 'strong';
}

let known: PhoneStrength | undefined;
export const phoneStrength = (): PhoneStrength =>
  (known ??= strengthOf({ os: Platform.OS, model: Device.modelId, memory: Device.totalMemory, year: Device.deviceYearClass }));
