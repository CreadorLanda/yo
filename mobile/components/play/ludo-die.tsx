import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { Drawing } from '@/components/play/drawing';
import { dieFace } from '@/components/play/drawings/ludo';
import { LUDO_FALLS } from '@/data/play-ludo';

/** The last of it, lying still: the value is there to be read before a piece moves. */
const LIES = 150;

/**
 * The die. It starts to roll with the finger and lands when the server says on
 * what: the phone only draws what fell.
 */
export function Die({ value, thrown, rolling, can, mine, size, color, still, label, onPress }: {
  /** What fell last. */
  value?: number;
  /** Which throw that was. Each new one falls; the one there was when this opened does not. */
  thrown: number;
  /** Thrown here, and the answer is on its way. */
  rolling: boolean;
  /** It is mine to throw. */
  can: boolean;
  /** The throw is mine, and is felt when it lands. */
  mine: boolean;
  size: number;
  /** Whose turn it is. */
  color: string;
  still: boolean;
  label: string;
  onPress: () => void;
}) {
  const [face, setFace] = useState(value ?? 6);
  /** The last throw that fell here. */
  const fell = useRef(thrown);
  /** What it lies on, for when something else happens before it does. */
  const lies = useRef(value ?? 6);
  const spin = useSharedValue(0);
  const high = useSharedValue(0);
  const beat = useSharedValue(0);

  useEffect(() => {
    lies.current = value ?? lies.current;
    const show = () => setFace(lies.current);
    const fresh = thrown > 0 && thrown !== fell.current;
    fell.current = thrown || fell.current;
    const falls = !still && (rolling || fresh);
    if (!falls) {
      spin.set(0);
      high.set(0);
      show();
      return;
    }
    const tumble = setInterval(() => setFace((now) => (now + 1 + Math.floor(Math.random() * 4)) % 6 + 1), 70);
    spin.set(0);
    if (rolling) {
      spin.set(withRepeat(withTiming(1, { duration: 380, easing: Easing.linear }), -1));
      high.set(withTiming(1, { duration: 140, easing: Easing.out(Easing.quad) }));
      return () => clearInterval(tumble);
    }
    const drop = LUDO_FALLS - LIES;
    spin.set(withTiming(1, { duration: drop, easing: Easing.out(Easing.quad) }));
    high.set(
      withSequence(
        withTiming(1, { duration: drop * 0.3, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: drop * 0.4, easing: Easing.in(Easing.quad) }),
        withTiming(0.22, { duration: drop * 0.15, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: drop * 0.15, easing: Easing.in(Easing.quad) }),
      ),
    );
    const land = setTimeout(() => {
      clearInterval(tumble);
      show();
      if (mine) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }, drop * 0.7);
    return () => {
      clearInterval(tumble);
      clearTimeout(land);
    };
    // Once for each throw, whatever else changes meanwhile.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thrown, rolling, value]);

  useEffect(() => {
    beat.set(can && !still ? withRepeat(withTiming(1, { duration: 620, easing: Easing.inOut(Easing.quad) }), -1, true) : withTiming(0, { duration: 120 }));
  }, [can, still, beat]);

  const body = useAnimatedStyle(() => ({
    transform: [{ translateY: -high.value * size * 0.3 }, { rotate: `${spin.value * 360}deg` }, { scale: 1 + high.value * 0.12 }],
  }));
  const ring = useAnimatedStyle(() => ({ opacity: 0.55 + beat.value * 0.45, transform: [{ scale: 1 + beat.value * 0.08 }] }));
  return (
    <Pressable
      onPress={onPress}
      disabled={!can}
      hitSlop={10}
      accessibilityRole="button"
      aria-disabled={!can}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.middle, { width: size, height: size }, pressed && { transform: [{ scale: 0.94 }] }]}
    >
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: size * 0.3, borderWidth: can ? 4 : 2.5, borderColor: color }, ring]} />
      <Animated.View pointerEvents="none" style={body}>
        <View style={{ width: size * 0.76, height: size * 0.76 }}>
          <Drawing svg={dieFace(face)} w={size * 0.76} h={size * 0.76} />
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({ middle: { alignItems: 'center', justifyContent: 'center' } });
