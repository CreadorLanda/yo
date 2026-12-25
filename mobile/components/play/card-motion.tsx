import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { CardBack } from '@/components/play/french-card';
import { CARD_TALL, type Box } from '@/data/play-cards';

/**
 * How cards move at a table: to where they lie from where they were, and off
 * it again. Shared values rather than entering animations, which a browser
 * does not run when they are our own.
 */

/** Where a card comes from: how far from its place, and how large it is there. */
export type From = { x: number; y: number; scale: number };

const FLIES = 280;

/** What is in it arrives from `from`. Without one it is simply there. `faceDown` turns it over on the way. */
export function Arrive({ from, delay = 0, inSight, faceDown, spin = 0, high = 0, children }: {
  from?: From;
  delay?: number;
  /** It is seen lying there until it sets off. */
  inSight?: boolean;
  faceDown?: number;
  /** How far round it is when it sets off. */
  spin?: number;
  /** How much nearer it comes halfway, as something thrown in an arc does. */
  high?: number;
  children: ReactNode;
}) {
  // Kept from the first time: what moves it later is the layout.
  const [start] = useState(from);
  const [landed, setLanded] = useState(!from);
  const p = useSharedValue(start ? 0 : 1);
  useEffect(() => {
    if (!start) return;
    p.set(withDelay(delay, withTiming(1, { duration: FLIES, easing: Easing.out(Easing.cubic) })));
    const id = setTimeout(() => setLanded(true), delay + FLIES);
    return () => clearTimeout(id);
    // Once, when it is put on the table.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const turns = !!start && faceDown !== undefined;
  const style = useAnimatedStyle(() => {
    if (!start) return {};
    const away = 1 - p.value;
    const size = 1 - (1 - start.scale) * away + high * Math.sin(Math.PI * Math.min(1, p.value));
    return {
      // Until it sets off it is one more in the deck, or in a hand nobody sees.
      opacity: delay > 0 && !inSight && p.value === 0 ? 0 : 1,
      transform: [
        { translateX: start.x * away },
        { translateY: start.y * away },
        { rotate: `${spin * away}deg` },
        { scaleX: size * (turns ? Math.max(0.04, Math.abs(1 - 2 * p.value)) : 1) },
        { scaleY: size },
      ],
    };
  });
  const back = useAnimatedStyle(() => ({ opacity: p.value < 0.5 ? 1 : 0 }));
  return (
    <Animated.View style={style}>
      {children}
      {turns && !landed ? (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, back]}>
          <CardBack width={faceDown} />
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

/** What my hand is bringing here by itself: not to be seen until it lands, at `at`. */
export function Lands({ at, children }: { at: number; children: ReactNode }) {
  const [due] = useState(() => at - Date.now());
  const seen = useSharedValue(due > 0 ? 0 : 1);
  useEffect(() => {
    if (due > 0) seen.set(withDelay(Math.max(0, at - Date.now()), withTiming(1, { duration: 0 })));
    // Once, when it is put on the table.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const style = useAnimatedStyle(() => ({ opacity: seen.value }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

const LEAVES = 340;

/** A card in the middle: it arrives, may be the one that takes the trick, and goes with the rest. */
export function TrickCard({ at, width, from, lands, to, leaving, ring, tilt, children }: {
  at: { x: number; y: number };
  width: number;
  from?: From;
  /** When it lands, if my hand is bringing it. */
  lands?: number;
  /** Where it goes when the trick is over. */
  to: { x: number; y: number };
  leaving: boolean;
  /** The colour round it when it took the trick. */
  ring?: string;
  tilt: number;
  children: ReactNode;
}) {
  // How it came here does not change when my hand brings another one.
  const [brought] = useState(lands);
  const q = useSharedValue(0);
  const lifted = useSharedValue(0);
  useEffect(() => {
    q.set(leaving ? withTiming(1, { duration: LEAVES, easing: Easing.in(Easing.quad) }) : 0);
  }, [leaving, q]);
  useEffect(() => {
    // Once it has landed.
    lifted.set(ring ? withDelay(FLIES, withTiming(1, { duration: 160 })) : 0);
  }, [ring, lifted]);
  const [dx, dy] = [to.x - at.x, to.y - at.y];
  const style = useAnimatedStyle(() => ({
    opacity: 1 - Math.max(0, q.value - 0.5) * 2,
    transform: [
      { translateX: dx * q.value },
      { translateY: dy * q.value },
      { rotate: `${tilt * (1 - q.value)}deg` },
      { scale: (1 + 0.08 * lifted.value) * (1 - 0.45 * q.value) },
    ],
  }));
  const glow = useAnimatedStyle(() => ({ opacity: lifted.value * (1 - q.value) }));
  const tall = width * CARD_TALL;
  return (
    <Animated.View
      testID="trick-card"
      pointerEvents="none"
      style={[styles.at, { left: at.x - width / 2, top: at.y - tall / 2, width, height: tall, zIndex: Math.round(at.y) + (ring ? 1000 : 0) }, style]}
    >
      {brought ? <Lands at={brought}>{children}</Lands> : <Arrive from={from}>{children}</Arrive>}
      {ring ? <Animated.View style={[styles.ring, { borderColor: ring, borderRadius: width * 0.1 + 4 }, glow]} /> : null}
    </Animated.View>
  );
}

export type Flight = { key: string; to: Box; delay: number };

/** Cards nobody else may see, on their way from the stock to someone. */
export function Flights({ list, from, width }: { list: readonly Flight[]; from: { x: number; y: number }; width: number }) {
  return list.map((f) => <Backwards key={f.key} name={f.key} from={from} to={{ x: f.to.x + f.to.w / 2, y: f.to.y + f.to.h / 2 }} delay={f.delay} width={width} />);
}

function Backwards({ name, from, to, delay, width }: { name: string; from: { x: number; y: number }; to: { x: number; y: number }; delay: number; width: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withDelay(delay, withTiming(1, { duration: FLIES + 60, easing: Easing.inOut(Easing.quad) })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const style = useAnimatedStyle(() => ({
    opacity: p.value === 0 ? 0 : 1 - Math.max(0, p.value - 0.75) * 4,
    transform: [{ translateX: (to.x - from.x) * p.value }, { translateY: (to.y - from.y) * p.value }, { scale: 1 - 0.4 * p.value }],
  }));
  return (
    <Animated.View testID="flight" nativeID={name} pointerEvents="none" style={[styles.at, styles.over, { left: from.x - width / 2, top: from.y - (width * CARD_TALL) / 2 }, style]}>
      <CardBack width={width} />
    </Animated.View>
  );
}

/** A ring round someone, drawn over them. */
export function Halo({ box, color, radius, style }: { box: Box; color: string; radius: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      pointerEvents="none"
      style={[styles.at, { left: box.x - 3, top: box.y - 3, width: box.w + 6, height: box.h + 6, borderWidth: 3, borderColor: color, borderRadius: radius + 3 }, style]}
    />
  );
}

export const TRICK = { flies: FLIES, leaves: LEAVES };

const styles = StyleSheet.create({
  at: { position: 'absolute' },
  over: { zIndex: 2000 },
  ring: { position: 'absolute', left: -4, right: -4, top: -4, bottom: -4, borderWidth: 4 },
});
