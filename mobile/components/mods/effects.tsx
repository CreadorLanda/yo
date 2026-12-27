import { useEffect, useMemo } from 'react';
import { AccessibilityInfo, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, interpolate, runOnJS, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { Text } from '@/components/ui/text';
import type { Effect } from '@/data/mods/host';
import { painter } from '@/data/mods/style';
import { withAlpha } from '@/data/theme-model';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** What flies over the chat. The shake is of the chat, and the sound is of the phone. */
export type Flying = Extract<Effect, { name: 'confetti' | 'rain' | 'flash' }>;

const PAPERS = 44;
const DROPS = 18;
const CONFETTI_MS = 2200;
const FLASH_MS = 420;
const LETTER = 34;

/** The same number for the same piece, between 0 and 1. A picture that is drawn again does not change. */
const chance = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * An effect that a mod asked for, over the conversation and never under a finger.
 * All of it follows one value on the thread that draws. With reduced motion it
 * comes and goes where it is, and nothing flies.
 */
export function ModEffects({ effect, playKey, by, onDone }: { effect: Flying | null; playKey: number; /** The name of the mod. */ by?: string; onDone: () => void }) {
  const calm = useReduceMotion();
  const p = useSharedValue(0);
  const ms = !effect ? 0 : effect.name === 'rain' ? effect.ms : effect.name === 'flash' ? FLASH_MS : CONFETTI_MS;
  useEffect(() => {
    if (!ms) return;
    p.value = 0;
    p.value = withTiming(1, { duration: calm ? Math.min(ms, 900) : ms, easing: Easing.linear }, (whole) => {
      if (whole) runOnJS(onDone)();
    });
    if (by) AccessibilityInfo.announceForAccessibility(t('mods.effect_by', { name: by }));
  }, [ms, playKey, calm, by, onDone, p]);
  if (!effect) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} aria-hidden importantForAccessibility="no-hide-descendants">
      {effect.name === 'flash' ? <Flash p={p} color={effect.color} calm={calm} /> : effect.name === 'rain' ? <Rain p={p} emoji={effect.emoji} calm={calm} /> : <Confetti p={p} colors={effect.colors} calm={calm} />}
    </View>
  );
}

function Flash({ p, color, calm }: { p: SharedValue<number>; color: string; calm: boolean }) {
  const { colors } = useTheme();
  const paint = painter(colors as unknown as Record<string, string>, withAlpha)(color) ?? colors.primary;
  // One soft light and never two: repeated flashes make some people ill.
  const style = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0, 0.25, 1], [0, calm ? 0.18 : 0.42, 0]) }));
  return <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: paint }, style]} />;
}

function Confetti({ p, colors: asked, calm }: { p: SharedValue<number>; colors: string[]; calm: boolean }) {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const paints = useMemo(() => {
    const paint = painter(colors as unknown as Record<string, string>, withAlpha);
    const own = asked.flatMap((c) => paint(c) ?? []);
    return own.length ? own : [colors.primary, colors.success, colors.warning, colors.textSecondary];
  }, [asked, colors]);
  return (
    <>
      {Array.from({ length: calm ? 16 : PAPERS }, (_, i) => (
        <Paper key={i} i={i} p={p} color={paints[i % paints.length]} width={width} height={height} calm={calm} />
      ))}
    </>
  );
}

function Paper({ i, p, color, width, height, calm }: { i: number; p: SharedValue<number>; color: string; width: number; height: number; calm: boolean }) {
  const { x, up, side, turn, w, h, late, sway } = useMemo(() => {
    const left = i % 2 === 0;
    return {
      // Thrown from both sides, a little below the middle.
      x: left ? -12 : width + 12,
      side: (left ? 1 : -1) * width * (0.2 + chance(i, 1) * 0.75),
      up: height * (0.28 + chance(i, 2) * 0.42),
      turn: (chance(i, 3) - 0.5) * 1800,
      w: 6 + chance(i, 4) * 5,
      h: 9 + chance(i, 5) * 8,
      late: chance(i, 6) * 0.12,
      sway: (chance(i, 7) - 0.5) * 60,
    };
  }, [i, width, height]);
  const style = useAnimatedStyle(() => {
    if (calm) return { opacity: interpolate(p.value, [0, 0.2, 0.7, 1], [0, 1, 1, 0]), transform: [{ translateX: x + side }, { translateY: height * 0.62 - up }, { rotate: `${turn / 20}deg` }] };
    const s = Math.max(0, Math.min(1, (p.value - late) / (1 - late)));
    // Quick at the throw, and then it falls slower than a stone, turning.
    const out = 1 - (1 - s) * (1 - s) * (1 - s);
    const y = height * 0.62 - up * Math.sin(Math.min(1, s * 1.9) * (Math.PI / 2)) + Math.max(0, s - 0.35) ** 2 * height * 1.7;
    return {
      opacity: s <= 0 ? 0 : interpolate(s, [0, 0.05, 0.82, 1], [0, 1, 1, 0]),
      transform: [{ translateX: x + side * out + Math.sin(s * 9 + i) * sway * s }, { translateY: y }, { rotate: `${turn * s}deg` }, { scaleY: Math.cos(s * 14 + i) }],
    };
  });
  return <Animated.View style={[styles.piece, { width: w, height: h, backgroundColor: color }, style]} />;
}

function Rain({ p, emoji, calm }: { p: SharedValue<number>; emoji: string; calm: boolean }) {
  const { width, height } = useWindowDimensions();
  return (
    <>
      {Array.from({ length: calm ? 6 : DROPS }, (_, i) => (
        <Drop key={i} i={i} p={p} emoji={emoji} width={width} height={height} calm={calm} />
      ))}
    </>
  );
}

function Drop({ i, p, emoji, width, height, calm }: { i: number; p: SharedValue<number>; emoji: string; width: number; height: number; calm: boolean }) {
  const { x, late, size, tilt, pace } = useMemo(
    () => ({
      // One column each, out of its middle, so that they never fall in a line.
      x: ((i + 0.15 + chance(i, 1) * 0.7) / (calm ? 6 : DROPS)) * width - LETTER / 2,
      late: chance(i, 2) * 0.42,
      size: 0.7 + chance(i, 3) * 0.7,
      tilt: (chance(i, 4) - 0.5) * 70,
      pace: 0.5 + chance(i, 5) * 0.08,
    }),
    [i, width, calm],
  );
  const style = useAnimatedStyle(() => {
    if (calm) return { opacity: interpolate(p.value, [0, 0.2, 0.7, 1], [0, 1, 1, 0]), transform: [{ translateX: x }, { translateY: height * (0.25 + 0.08 * (i % 3)) }, { scale: size }] };
    const s = Math.max(0, Math.min(1, (p.value - late) / pace));
    return {
      opacity: s <= 0 || s >= 1 ? 0 : 1,
      transform: [{ translateX: x + Math.sin(s * 5 + i) * 14 }, { translateY: -60 + (height + 120) * s * (0.55 + 0.45 * s) }, { rotate: `${tilt * (s - 0.5) * 2}deg` }, { scale: size }],
    };
  });
  return (
    <Animated.View style={[styles.piece, style]}>
      <Text style={styles.letter} allowFontScaling={false}>{emoji}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  piece: { position: 'absolute', left: 0, top: 0, borderRadius: 2 },
  letter: { fontSize: LETTER, lineHeight: LETTER * 1.3 },
});
