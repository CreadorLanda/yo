import { useEffect } from 'react';

import { volumeRaised } from '@/data/volume-raised';

/**
 * Calls `onRaised` each time the person presses volume up while `enabled`.
 *
 * Needs the native volume module. A build made before it was added (an older
 * dev client) has none, and then this quietly does nothing: the on-screen
 * sound button still works.
 */
export function useVolumeUp(enabled: boolean, onRaised: () => void): void {
  useEffect(() => {
    if (!enabled) return;
    let sub: { remove: () => void } | null = null;
    let cancelled = false;
    let last: number | null = null;
    try {
      // Loaded here, not at the top, so a build without the module never
      // touches it.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const vm = require('react-native-volume-manager') as typeof import('react-native-volume-manager');
      vm.getVolume()
        .then((r) => {
          if (!cancelled && last === null) last = r.volume;
        })
        .catch(() => {});
      sub = vm.addVolumeListener(({ volume }) => {
        if (last !== null && volumeRaised(last, volume)) onRaised();
        last = volume;
      });
    } catch {
      // Not linked in this build.
    }
    return () => {
      cancelled = true;
      sub?.remove();
    };
  }, [enabled, onRaised]);
}
