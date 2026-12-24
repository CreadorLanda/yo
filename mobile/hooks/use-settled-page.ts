import { useNavigation } from 'expo-router';
import { useLayoutEffect } from 'react';
import { Platform } from 'react-native';

import { leaveOnceIn, type PageNavigation } from '@/components/motion/settled-page';

/** For a page that opens over another and can be pulled to refresh: see `leaveOnceIn`. */
export function useSettledPage() {
  const navigation = useNavigation();
  // Before anything else can be touched: a tab pressed right after is quicker
  // than an ordinary effect.
  useLayoutEffect(() => {
    if (Platform.OS !== 'android') return;
    return leaveOnceIn(navigation as unknown as PageNavigation<unknown>);
  }, [navigation]);
}
