import { memo, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Springs } from '@/constants/motion';
import { PlayColors } from '@/constants/theme';
import { drawnLine, type Line } from '@/data/web-games/model';
import { useReduceMotion } from '@/hooks/use-reduce-motion';

const Drawn = Animated.createAnimatedComponent(Path);
/** Of the width of the cover: read on a card, and no heavier on a whole screen. */
const THICK = 0.0115;
const LEAST = 3.4;
/** The light that runs along it, of its length. */
const LIGHT = 0.16;

/**
 * What was done in a game, as one gold thread over its cover: a shot, a flight.
 * It draws itself from where it began, and ties a knot where it ends. While a
 * game is on its way a light runs along it, which is all the waiting there is
 * to see.
 */
export const Thread = memo(function Thread({ line, w, h, top = 0, draws = false, runs = false, knot = true }: {
  line: Line;
  /** The size of the whole cover. */
  w: number;
  h: number;
  /** How much of the cover is above what is seen. */
  top?: number;
  /** It draws itself now. Otherwise it is there. */
  draws?: boolean;
  /** A light runs along it. */
  runs?: boolean;
  /** Tied where it ends. */
  knot?: boolean;
}) {
  const still = useReduceMotion();
  const { d, length, end } = useMemo(() => drawnLine(line, w, h, top), [line, w, h, top]);
  const thick = Math.max(LEAST, w * THICK);
  const drawn = useSharedValue(draws ? 0 : 1);
  const tied = useSharedValue(draws ? 0 : 1);
  const light = useSharedValue(0);

  useEffect(() => {
    if (!draws) return;
    if (still) {
      drawn.value = 1;
      tied.value = 1;
      return;
    }
    drawn.value = withDelay(DRAW.after, withTiming(1, { duration: DRAW.takes, easing: Easing.bezier(0.5, 0, 0.15, 1) }));
    tied.value = withDelay(DRAW.after + DRAW.takes * 0.82, withSpring(1, Springs.pop));
  }, [draws, still, drawn, tied]);

  useEffect(() => {
    if (!runs || still) {
      light.value = withTiming(0, { duration: 160 });
      return;
    }
    light.value = withRepeat(withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: 1150, easing: Easing.bezier(0.45, 0, 0.35, 1) }), withDelay(160, withTiming(1, { duration: 0 }))), -1);
  }, [runs, still, light]);

  // One dash as long as the line, that comes in from behind its beginning.
  const gap = length + thick * 4;
  const inked = useAnimatedProps(() => ({ strokeDashoffset: gap * (1 - drawn.value) }));
  const lit = useAnimatedProps(() => ({ strokeDashoffset: length * LIGHT - (length * (1 + LIGHT) + thick) * light.value, strokeOpacity: light.value > 0 && light.value < 1 ? 0.95 : 0 }));
  const tie = useAnimatedStyle(() => ({ opacity: Math.min(1, tied.value * 3), transform: [{ rotate: '45deg' }, { scale: tied.value }] }));
  const size = thick * 2.9;
  const stroke = { d, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Drawn {...stroke} stroke={PlayColors.goldInk} strokeOpacity={0.35} strokeWidth={thick * 1.6} strokeDasharray={[gap, gap]} animatedProps={inked} />
        <Drawn {...stroke} stroke={PlayColors.gold} strokeWidth={thick} strokeDasharray={[gap, gap]} animatedProps={inked} />
        {runs ? <Drawn {...stroke} stroke={PlayColors.cardPaper} strokeWidth={thick * 0.62} strokeDasharray={[length * LIGHT, length * 3]} animatedProps={lit} /> : null}
      </Svg>
      {knot ? <Animated.View style={[styles.knot, { left: end.x - size / 2, top: end.y - size / 2, width: size, height: size, borderRadius: size * 0.16, borderWidth: Math.max(1, thick * 0.3) }, tie]} /> : null}
    </View>
  );
});

export const DRAW = { after: 260, takes: 1050 };

const styles = StyleSheet.create({
  knot: { position: 'absolute', backgroundColor: PlayColors.gold, borderColor: PlayColors.goldInk },
});
