import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, withRepeat, withSequence, withSpring, withTiming, type DerivedValue } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';

import { Drawing } from '@/components/play/drawing';
import { dieFace } from '@/components/play/drawings/ludo';
import { PlayColors } from '@/constants/theme';
import { DIE_EDGE, dieAt, dieHits, dieSeen, type Box, type Seen } from '@/data/die-roll';
import { LUDO_FALLS } from '@/data/play-ludo';

/** The last of it, lying still: the value is there to be read before a piece moves. */
const LIES = 260;
/** Once round the screen, while the answer is not here yet. */
const ROUND = 900;
/** The least of the way that it still goes once it is known what fell. */
const LEAST = 0.55;
/** Between it and the edge of the screen. */
const MARGIN = 14;
const NOWHERE: Box = { left: 0, right: 0, top: 0, bottom: 0 };

const AnimatedPath = Animated.createAnimatedComponent(Path);

/**
 * The die. It leaves with the finger, tumbles from wall to wall across the whole
 * screen, and comes back to its place with what the server said fell: the phone
 * only draws it.
 */
export function Die({ second, value, thrown, rolling, can, mine, size, color, still, label, onPress }: {
  /** The other of two: it goes the other way. */
  second?: boolean;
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
  const place = useRef<View>(null);
  /** The same as `box`, for this side: a shared value is not there to be read as soon as it is set. */
  const area = useRef(NOWHERE);
  const screen = useWindowDimensions();
  /** How much of the way it has gone, and where it ends: one time round, or two when the answer came late. */
  const way = useSharedValue(0);
  const end = useSharedValue(1);
  const flies = useSharedValue(0);
  const box = useSharedValue<Box>(NOWHERE);
  const turn = useSharedValue<1 | -1>(second ? -1 : 1);
  const shows = useSharedValue(value ?? 6);
  const pop = useSharedValue(0);
  const wave = useSharedValue(0);
  const beat = useSharedValue(0);

  const leave = () => {
    way.set(0);
    end.set(1);
    turn.set(turn.value > 0 ? -1 : 1);
    pop.set(0);
    place.current?.measureInWindow((x, y, w, h) => {
      const [cx, cy] = [x + w / 2, y + h / 2];
      const edge = size * 0.5 + MARGIN;
      area.current = { left: Math.min(0, edge - cx), right: Math.max(0, screen.width - edge - cx), top: Math.min(0, edge + MARGIN * 2 - cy), bottom: Math.max(0, screen.height - edge - cy) };
      box.set(area.current);
    });
    flies.set(1);
  };

  useEffect(() => {
    lies.current = value ?? lies.current;
    const show = () => {
      setFace(lies.current);
      shows.set(lies.current);
    };
    const fresh = thrown > 0 && thrown !== fell.current;
    fell.current = thrown || fell.current;
    const falls = !still && (rolling || fresh);
    if (!falls) {
      flies.set(0);
      pop.set(0);
      show();
      return;
    }
    if (rolling) {
      leave();
      way.set(withRepeat(withTiming(1, { duration: ROUND, easing: Easing.linear }), -1));
      return;
    }
    // Already on its way, it goes on from where it is. Somebody else's leaves now.
    if (!flies.value) leave();
    const from = way.value;
    const to = 1 - from >= LEAST ? 1 : 2;
    const drop = LUDO_FALLS - LIES;
    end.set(to);
    // It is turning too fast for anybody to see the number change.
    shows.set(lies.current);
    way.set(withTiming(to, { duration: drop, easing: Easing.out(Easing.quad) }));
    const timers = mine
      ? dieHits(area.current, turn.value)
          .map((hit) => (hit + (hit > from ? 0 : 1) - from) / (to - from))
          .filter((u) => u > 0 && u < 1)
          .map((u) => setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}), drop * (1 - Math.sqrt(1 - u))))
      : [];
    timers.push(
      setTimeout(() => {
        show();
        flies.set(0);
        // And here is what fell.
        pop.set(withSequence(withTiming(1, { duration: 90, easing: Easing.out(Easing.quad) }), withSpring(0, { damping: 11, stiffness: 260, mass: 0.7 })));
        wave.set(0);
        wave.set(withTiming(1, { duration: 480, easing: Easing.out(Easing.cubic) }));
        if (mine) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
      }, drop),
    );
    return () => timers.forEach(clearTimeout);
    // Once for each throw, whatever else changes meanwhile.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thrown, rolling, value]);

  useEffect(() => {
    beat.set(can && !still ? withRepeat(withTiming(1, { duration: 620, easing: Easing.inOut(Easing.quad) }), -1, true) : withTiming(0, { duration: 120 }));
  }, [can, still, beat]);

  /** From the middle of the die to a side, as large as it lies. */
  const half = size * 0.334;
  const spot = useDerivedValue(() => dieAt(way.value > 1 ? way.value - 1 : way.value, box.value, turn.value));
  const seen = useDerivedValue<Seen>(() => (flies.value ? dieSeen(shows.value, end.value - way.value, half) : { sides: [], pips: NONE }));

  const rests = useAnimatedStyle(() => ({ opacity: flies.value ? 0 : 1, transform: [{ scale: 1 + pop.value * 0.5 }] }));
  const ring = useAnimatedStyle(() => ({ opacity: 0.55 + beat.value * 0.45, transform: [{ scale: 1 + beat.value * 0.08 }] }));
  const lands = useAnimatedStyle(() => ({ opacity: wave.value === 0 || wave.value === 1 ? 0 : 0.8 * (1 - wave.value), transform: [{ scale: 0.7 + wave.value * 1.3 }] }));
  const flying = useAnimatedStyle(() => ({
    opacity: flies.value,
    transform: [{ translateX: spot.value.x }, { translateY: spot.value.y - spot.value.high * size * 0.45 }, { scale: 1.15 + spot.value.high * 0.6 }],
  }));
  // What it casts stays on the table, softer and wider the higher it is.
  const cast = useAnimatedStyle(() => ({
    opacity: flies.value * (0.3 - 0.18 * spot.value.high),
    transform: [{ translateX: spot.value.x + spot.value.high * size * 0.12 }, { translateY: spot.value.y + size * 0.3 + spot.value.high * size * 0.3 }, { scale: 1 + spot.value.high * 0.5 }],
  }));
  const ROOM = size * 1.5;
  const middle = { position: 'absolute', left: (size - ROOM) / 2, top: (size - ROOM) / 2, width: ROOM, height: ROOM } as const;
  return (
    <Pressable
      ref={place}
      onPress={onPress}
      disabled={!can}
      hitSlop={10}
      accessibilityRole="button"
      aria-disabled={!can}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.middle, { width: size, height: size }, pressed && { transform: [{ scale: 0.94 }] }]}
    >
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: size * 0.3, borderWidth: can ? 4 : 2.5, borderColor: color }, ring]} />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: size * 0.3, borderWidth: 4, borderColor: color }, lands]} />
      <Animated.View pointerEvents="none" style={rests}>
        <View style={{ width: size * 0.76, height: size * 0.76 }}>
          <Drawing svg={dieFace(face)} w={size * 0.76} h={size * 0.76} />
        </View>
      </Animated.View>
      {still ? null : (
        <>
          <Animated.View pointerEvents="none" style={[styles.cast, { left: size * 0.14, top: size * 0.3, width: size * 0.72, height: size * 0.4, borderRadius: size }, cast]} />
          <Animated.View pointerEvents="none" style={[middle, flying]}>
            <Svg width={ROOM} height={ROOM}>
              <G x={ROOM / 2} y={ROOM / 2}>
                {[0, 1, 2].map((i) => (
                  <Side key={i} seen={seen} i={i} edge={half * DIE_EDGE} />
                ))}
                <Pips seen={seen} />
              </G>
            </Svg>
          </Animated.View>
        </>
      )}
    </Pressable>
  );
}

/** A drawing of nothing: an empty one is an error on a phone. */
const NONE = 'M0 0';
/** In the light, beside it, and in the shade. */
const TONES = [PlayColors.cardPaper, PlayColors.pin.shade, PlayColors.dieShade];

function Side({ seen, i, edge }: { seen: DerivedValue<Seen>; i: number; edge: number }) {
  const drawn = useAnimatedProps(() => ({ d: seen.value.sides[i] ?? NONE }));
  return <AnimatedPath animatedProps={drawn} fill={TONES[i]} stroke={TONES[i]} strokeWidth={edge} strokeLinejoin="round" />;
}
function Pips({ seen }: { seen: DerivedValue<Seen> }) {
  const drawn = useAnimatedProps(() => ({ d: seen.value.pips || NONE }));
  return <AnimatedPath animatedProps={drawn} fill={PlayColors.violetInk} />;
}

const styles = StyleSheet.create({
  middle: { alignItems: 'center', justifyContent: 'center' },
  cast: { position: 'absolute', backgroundColor: PlayColors.ink },
});
