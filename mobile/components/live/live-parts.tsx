import Ionicons from '@expo/vector-icons/Ionicons';
import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { liveLook, type LiveLook } from '@/data/live-look';
import { useTheme } from '@/hooks/use-theme';

const Picture = createContext(false);

/**
 * Says whether what is inside is written over a picture. Everything in a live
 * or a call takes its colours from `useLiveLook`, which follows the theme
 * either way.
 */
export function LiveGround({ picture, children }: { picture: boolean; children: ReactNode }) {
  return <Picture.Provider value={picture}>{children}</Picture.Provider>;
}

/** `over` is for the component that draws the `LiveGround` itself. */
export function useLiveLook(over?: boolean): LiveLook {
  const inside = useContext(Picture);
  const picture = over ?? inside;
  const { colors, layout, isDark } = useTheme(picture ? 'dark' : undefined);
  return useMemo(() => liveLook(colors, layout, isDark, picture), [colors, layout, isDark, picture]);
}

/** The theme's own ground, where there is no picture to stand on. */
export function LiveBackdrop() {
  const look = useLiveLook();
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: look.ground }]}>
      <ScreenBackdrop dark={look.picture} />
    </View>
  );
}

/** Darkens an edge of a picture so white text reads on it. */
export function Shade({ edge, height }: { edge: 'top' | 'bottom'; height: number }) {
  const { shade } = useLiveLook();
  if (!shade) return null;
  const top = edge === 'top';
  return (
    <View pointerEvents="none" style={[styles.shade, { height }, top ? { top: 0 } : { bottom: 0 }]}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={`shade-${edge}`} x1="0" y1={top ? '0' : '1'} x2="0" y2={top ? '1' : '0'}>
            <Stop offset="0" stopColor="#000" stopOpacity={0.62} />
            <Stop offset="1" stopColor="#000" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#shade-${edge})`} />
      </Svg>
    </View>
  );
}

/** A round button of the live. `tone` is what it says, not only how it looks. */
export function RoundBtn({
  icon,
  label,
  onPress,
  size = 44,
  tone = 'plain',
  badge,
  style,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  size?: number;
  /** `off`: a microphone or a camera that is off. `on`: waiting for something. */
  tone?: 'plain' | 'off' | 'on' | 'live';
  badge?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const look = useLiveLook();
  const [ground, ink] = {
    plain: [look.chip, look.text],
    off: [look.off, look.offInk],
    on: [look.main, look.mainInk],
    live: [look.live, look.liveInk],
  }[tone];
  return (
    <Pressable
      onPress={onPress}
      hitSlop={size < 44 ? (44 - size) / 2 : 0}
      style={({ pressed }) => [
        styles.round,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: ground, borderColor: tone === 'plain' ? look.line : 'transparent' },
        pressed && styles.pressed,
        style,
      ]}
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label} (${badge})` : label}
    >
      <Ionicons name={icon} size={Math.round(size * 0.5)} color={ink} />
      {badge ? (
        <View style={[styles.badge, { backgroundColor: look.live }]}>
          <Text style={[styles.badgeText, { color: look.liveInk }]}>{badge > 99 ? '99+' : badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Rings that spread from whoever is talking. Still for people who asked for less motion. */
export function Speaking({ on, size }: { on: boolean; size: number }) {
  const look = useLiveLook();
  const still = useReducedMotion();
  const beat = useSharedValue(0);
  useEffect(() => {
    if (!on || still) {
      cancelAnimation(beat);
      beat.value = 0;
      return;
    }
    beat.value = withRepeat(withTiming(1, { duration: 1300, easing: Easing.out(Easing.quad) }), -1);
    return () => cancelAnimation(beat);
  }, [on, still, beat]);
  const wave = useAnimatedStyle(() => ({ opacity: 0.5 * (1 - beat.value), transform: [{ scale: 1 + beat.value * 0.24 }] }));
  if (!on) return null;
  const ring = { width: size, height: size, borderRadius: size / 2, borderColor: look.speaking };
  return (
    <View pointerEvents="none" style={styles.speaking}>
      <Animated.View style={[styles.ring, ring, wave]} />
      <View style={[styles.ring, ring]} />
    </View>
  );
}

const styles = StyleSheet.create({
  shade: { position: 'absolute', left: 0, right: 0 },
  round: { alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  pressed: { opacity: 0.7 },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    paddingHorizontal: Spacing.xs,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { ...Typography.micro, fontWeight: '700' },
  speaking: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', borderWidth: 3 },
});
