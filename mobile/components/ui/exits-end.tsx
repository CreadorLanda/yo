import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { useAppActive } from '@/hooks/use-app-active';

/** Twice a second: nobody touches again sooner than that, and it costs next to nothing. */
const EVERY_MS = 400;

/**
 * Takes away what has already faded.
 *
 * On Android a view with `exiting` stays over the screen once its animation has
 * ended, unseen, until something else is drawn: the first touch lands on it and
 * is lost. As long as the ground of Liquid moved without an end nobody noticed
 * (#846). Here a view that nobody sees changes its size now and then, and with
 * that what is over is removed.
 */
export function ExitsEnd() {
  const active = useAppActive();
  const wide = useSharedValue(1);
  useEffect(() => {
    if (!active) return;
    let n = 0;
    const timer = setInterval(() => (wide.value = 1 + (++n % 2)), EVERY_MS);
    return () => clearInterval(timer);
  }, [active, wide]);
  // A size and not an opacity: only what moves the layout goes all the way through.
  const style = useAnimatedStyle(() => ({ width: wide.value }));
  return <Animated.View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={[styles.speck, style]} />;
}

const styles = StyleSheet.create({ speck: { position: 'absolute', left: 0, top: 0, height: 1, opacity: 0 } });
