import { Platform } from 'react-native';

/**
 * Whether the phone is on silent, for a video wink's sound (#680).
 *
 * A wink is never worth a noise in a meeting, so the answer that matters is
 * "known to be off silent". Anything else, including a build without the
 * native volume module or a phone that does not answer in time, counts as
 * silent: the wink still plays, without its sound.
 *
 * Android reports silent, vibrate and a muted ring as silent. iOS has no
 * direct question for the switch; the module measures it and reports once
 * when listened to.
 */
export async function phoneIsSilent(timeoutMs = 400): Promise<boolean | null> {
  let vm: typeof import('react-native-volume-manager');
  try {
    // Loaded here, as in use-volume-up: an older build has no module.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    vm = require('react-native-volume-manager') as typeof import('react-native-volume-manager');
  } catch {
    return null;
  }
  try {
    if (Platform.OS === 'android') return await vm.isAndroidDeviceSilent();
    if (Platform.OS !== 'ios') return null;
    return await new Promise<boolean | null>((resolve) => {
      let done = false;
      let sub: { remove: () => void } | null = null;
      const finish = (value: boolean | null) => {
        if (done) return;
        done = true;
        try {
          sub?.remove();
        } catch {
          /* gone */
        }
        resolve(value);
      };
      const timer = setTimeout(() => finish(null), timeoutMs);
      sub = vm.addSilentListener(({ isMuted }) => {
        clearTimeout(timer);
        finish(isMuted);
      });
    });
  } catch {
    return null;
  }
}
