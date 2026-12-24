import { useEffect, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Times } from '@/constants/motion';

export type DockPage = 'attach' | 'tray';

const WEB = Platform.OS === 'web';
/** A page has to be told that what is out of sight cannot be reached with the keyboard either. */
export function reach(seen: boolean): object {
  'worklet';
  return WEB ? { visibility: seen ? 'visible' : 'hidden' } : {};
}

/** What the panel in the keyboard's place holds. Each is made the first time it is asked for, and kept. */
export function DockPages({ page, draw }: { page: DockPage; draw: (page: DockPage) => ReactNode }) {
  const [made, setMade] = useState<DockPage[]>([page]);
  if (!made.includes(page)) setMade([...made, page]);
  return (
    <View style={styles.fill}>
      {made.map((one) => (
        <Page key={one} front={one === page}>
          {draw(one)}
        </Page>
      ))}
    </View>
  );
}

function Page({ front, children }: { front: boolean; children: ReactNode }) {
  const p = useSharedValue(front ? 1 : 0);
  useEffect(() => {
    p.value = withTiming(front ? 1 : 0, { duration: Times.fade });
  }, [front, p]);
  const fading = useAnimatedStyle(() => ({ opacity: p.value, ...reach(p.value > 0) }));
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, fading]}
      pointerEvents={front ? 'auto' : 'none'}
      accessibilityElementsHidden={!front}
      importantForAccessibility={front ? 'auto' : 'no-hide-descendants'}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
