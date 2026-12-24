import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';

import { Springs } from '@/constants/motion';

/** Two icons in one place: a quarter turn, and one is the other. */
export function SwapIcon({ on, off, active }: { on: boolean; off: ReactNode; active: ReactNode }) {
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    p.value = withSpring(on ? 1 : 0, Springs.pop);
  }, [on, p]);
  const going = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, 1 - p.value * 2)),
    transform: [{ rotate: `${p.value * 90}deg` }, { scale: 1 - 0.4 * p.value }],
  }));
  const coming = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, p.value * 2 - 1)),
    transform: [{ rotate: `${(p.value - 1) * 90}deg` }, { scale: 0.6 + 0.4 * p.value }],
  }));
  return (
    <View>
      <Animated.View style={going}>{off}</Animated.View>
      <Animated.View style={[styles.over, coming]}>{active}</Animated.View>
    </View>
  );
}

/** The way back to the keyboard, drawn with the line of the icons beside it. */
export function KeyboardGlyph({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.6} strokeLinecap="round">
      <Rect x={2.5} y={5.5} width={19} height={13} rx={3} />
      <Path d="M6.5 9.4h.01M10.2 9.4h.01M13.8 9.4h.01M17.5 9.4h.01M6.5 12.2h.01M10.2 12.2h.01M13.8 12.2h.01M17.5 12.2h.01" strokeWidth={1.9} />
      <Path d="M8.6 15.2h6.8" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  over: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
});
