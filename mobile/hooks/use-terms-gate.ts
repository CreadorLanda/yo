import { usePathname } from 'expo-router';
import { Platform } from 'react-native';

import { useCurrentUser } from '@/data/auth-store';
import { useTermsNeeded } from '@/data/terms-store';

/**
 * Whether the terms cover the app now.
 *
 * A call on the screen goes first: somebody ringing is not kept waiting behind
 * a text, and the terms are back when the call ends or is put aside.
 */
export function useTermsGate(): boolean {
  const needed = useTermsNeeded(useCurrentUser()?.id ?? null);
  const path = usePathname();
  const calling = path.startsWith('/call/');
  // The galleries of a dev build have no session and are opened by address.
  const gallery = __DEV__ && Platform.OS === 'web' && path.startsWith('/dev/');
  return needed && !calling && !gallery;
}
