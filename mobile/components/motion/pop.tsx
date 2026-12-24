import { useEffect, useRef, type ReactNode } from 'react';
import { Platform, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { Springs, Times } from '@/constants/motion';

/**
 * Shows and hides something in place: it grows in, and fades out over whatever
 * takes its room. What is inside is never taken down, so a finger still on it
 * is not cut off; hidden, it cannot be touched or read.
 */
export function Pop({
  show,
  away,
  style,
  children,
}: {
  show: boolean;
  /** Where it stands once it is leaving, so that it no longer takes room. */
  away?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const p = useSharedValue(show ? 1 : 0);
  const was = useRef(show);
  useEffect(() => {
    if (was.current === show) return;
    was.current = show;
    p.value = show ? withSpring(1, Springs.pop) : withTiming(0, { duration: Times.fade });
  }, [show, p]);
  const moving = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0, 0.8], [0, 1], 'clamp'),
    transform: [{ scale: 0.6 + 0.4 * p.value }],
  }));

  // A page's tab key would still land on what cannot be seen.
  if (!show && Platform.OS === 'web') return null;
  return (
    <Animated.View
      style={[style, !show && away, moving]}
      pointerEvents={show ? 'auto' : 'none'}
      accessibilityElementsHidden={!show}
      importantForAccessibility={show ? 'auto' : 'no-hide-descendants'}
    >
      {children}
    </Animated.View>
  );
}
