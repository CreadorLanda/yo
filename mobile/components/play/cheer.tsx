import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { useTable } from '@/components/play/table-theme';
import { PlayColors } from '@/constants/theme';
import { useReduceMotion } from '@/hooks/use-reduce-motion';

const BITS = 26;
const LASTS = 1700;

/**
 * Bits of cloth thrown in the air when I win, once, and gone in a moment. Only
 * for a game that ended before my eyes.
 */
export function Cheer({ won, over }: { won: boolean; over: boolean }) {
  const still = useReduceMotion();
  // Whether it was seen being played, and whether that has been cheered.
  const [at, setAt] = useState({ over, seen: !over });
  if (at.over !== over) setAt({ over, seen: !over || !at.over });
  return over && won && at.seen && !still ? <Bits /> : null;
}

function Bits() {
  const c = useTable();
  const p = useSharedValue(0);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    p.value = withTiming(1, { duration: LASTS, easing: Easing.linear });
    // Once: it is made for one win.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const bits = useMemo(() => {
    const colors = [c.gold, c.main, ...Object.values(PlayColors.force).map((f) => f.face)];
    return Array.from({ length: BITS }, (_, i) => ({
      color: colors[i % colors.length],
      side: i % 2 ? 1 : -1,
      out: 0.12 + Math.random() * 0.5,
      high: 0.55 + Math.random() * 0.5,
      size: 8 + Math.random() * 7,
      turns: 1 + Math.random() * 3,
    }));
  }, [c.gold, c.main]);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.over]} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {bits.map((b, i) => <Bit key={i} p={p} {...b} {...size} />)}
    </View>
  );
}

/** One of them: up from the middle, and down as a rag falls. */
function Bit({ p, color, side, out, high, size, turns, w, h }: { p: SharedValue<number>; color: string; side: number; out: number; high: number; size: number; turns: number; w: number; h: number }) {
  const style = useAnimatedStyle(() => {
    const t = p.value;
    return {
      opacity: t === 0 || !w ? 0 : 1 - Math.max(0, t - 0.7) / 0.3,
      transform: [
        { translateX: w / 2 + side * out * w * (1 - (1 - t) * (1 - t)) },
        { translateY: h * (0.55 - high * 2.1 * t + high * 2.6 * t * t) },
        { rotate: `${turns * 360 * t * side}deg` },
        { scaleX: Math.cos(t * turns * 9) },
      ],
    };
  });
  return <Animated.View style={[styles.bit, { width: size, height: size * 1.5, backgroundColor: color }, style]} />;
}

const styles = StyleSheet.create({
  over: { zIndex: 4000 },
  bit: { position: 'absolute', left: 0, top: 0, borderRadius: 2 },
});
