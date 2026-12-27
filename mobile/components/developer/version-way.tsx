import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { G, Path, Rect } from 'react-native-svg';

import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { PlayColors, Typography } from '@/constants/theme';
import type { Way } from '@/data/creations/steps';
import { SHARES_UNTIL } from '@/data/play-list';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { t } from '@/i18n';

const Drawn = Animated.createAnimatedComponent(Path);
const THICK = 3.4;
const KNOT = 11;
const TALL = 30;
/** How far the thread hangs between two knots. */
const SWAY = 5.5;
const LIGHT = 26;

/**
 * The way of a version, from a computer to the gallery: a knot for each step
 * that is done, with the gold thread as far as it got. A light runs along the
 * step that is on its way, and where it was stopped the thread is broken.
 */
export function VersionWay({ way, words = true, label }: { way: Way; /** The names of the steps under it. */ words?: boolean; label: string }) {
  const [w, setW] = useState(0);
  const c = useTable();
  const large = useWindowDimensions().fontScale > SHARES_UNTIL;
  const named = words && !large;
  return (
    <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} accessible accessibilityRole="image" accessibilityLabel={label} style={{ minHeight: TALL }}>
      {w ? <Line way={way} w={w} /> : null}
      {named && w ? (
        <View style={styles.words} aria-hidden importantForAccessibility="no-hide-descendants">
          {way.steps.map((step, i) => {
            const room = w / (way.steps.length - 1);
            // The first and the last stand at the two ends, with all the room there is on their one side.
            const place = i === 0 ? styles.first : i === way.steps.length - 1 ? styles.last : { left: room * (i - 0.5), textAlign: 'center' as const };
            return (
              <Text key={step} style={[Typography.micro, styles.word, { width: room, color: i < way.done ? c.text : c.soft }, place]} numberOfLines={1} maxFontSizeMultiplier={1.25}>
                {t(`developer.step_${step}`)}
              </Text>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

function Line({ way: { steps, done, next }, w }: { way: Way; w: number }) {
  const c = useTable();
  const at = useMemo(() => {
    const [from, to] = [KNOT * 0.85, w - KNOT * 0.85];
    return steps.map((_, i) => from + ((to - from) * i) / (steps.length - 1));
  }, [steps, w]);
  const y = TALL / 2;
  const between = (i: number) => {
    const middle = (at[i] + at[i + 1]) / 2;
    return `M${at[i]} ${y} Q${middle} ${y + (i % 2 ? -SWAY : SWAY) * 2} ${at[i + 1]} ${y}`;
  };
  const gold = steps.slice(0, Math.max(0, done - 1)).map((_, i) => between(i));
  const left = steps.slice(done, steps.length).map((_, i) => between(done - 1 + i));
  const step = at.length > 1 ? at[1] - at[0] : 0;
  return (
    <Svg width={w} height={TALL}>
      {left.map((d, i) => (i === 0 && next === 'broke' ? null : <Path key={d} d={d} stroke={c.line} strokeWidth={THICK * 0.62} strokeLinecap="round" fill="none" />))}
      {gold.map((d) => (
        <G key={d}>
          <Path d={d} stroke={PlayColors.goldInk} strokeOpacity={0.35} strokeWidth={THICK * 1.5} strokeLinecap="round" fill="none" />
          <Path d={d} stroke={PlayColors.gold} strokeWidth={THICK} strokeLinecap="round" fill="none" />
        </G>
      ))}
      {next === 'goes' && done < steps.length ? <Running d={between(done - 1)} length={step} color={PlayColors.gold} /> : null}
      {next === 'broke' && done < steps.length ? (
        <>
          {/* What is held by the last knot swings down from it, and the rest never got there. */}
          <Path d={`M${at[done - 1]} ${y} q${step * 0.16} ${SWAY * 1.9} ${step * 0.3} ${SWAY * 1.6}`} stroke={PlayColors.gold} strokeWidth={THICK} strokeLinecap="round" fill="none" />
          <Path d={`M${at[done - 1] + step * 0.3} ${y + SWAY * 1.6} l${step * 0.05} -3 M${at[done - 1] + step * 0.3} ${y + SWAY * 1.6} l${step * 0.06} 1.5`} stroke={PlayColors.gold} strokeWidth={THICK * 0.4} strokeLinecap="round" fill="none" />
          <Path d={`M${at[done]} ${y} q${-step * 0.14} ${SWAY * 1.4} ${-step * 0.34} ${SWAY * 1.1}`} stroke={c.line} strokeWidth={THICK * 0.62} strokeLinecap="round" fill="none" />
        </>
      ) : null}
      {at.map((x, i) => {
        const tied = i < done;
        const size = tied ? KNOT : KNOT * 0.78;
        // The next one is for the person to tie.
        const theirs = next === 'waits' && i === done;
        return (
          <Rect
            key={x}
            x={x - size / 2}
            y={y - size / 2}
            width={size}
            height={size}
            rx={size * 0.18}
            transform={`rotate(45 ${x} ${y})`}
            fill={tied ? PlayColors.gold : c.tile}
            stroke={tied ? PlayColors.goldInk : theirs ? PlayColors.gold : c.line}
            strokeWidth={theirs ? 2 : 1.2}
          />
        );
      })}
    </Svg>
  );
}

/** A light along the step that is on its way. */
function Running({ d, length, color }: { d: string; length: number; color: string }) {
  const still = useReduceMotion();
  const at = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    at.value = withRepeat(withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: 1300, easing: Easing.bezier(0.45, 0, 0.35, 1) }), withDelay(260, withTiming(1, { duration: 0 }))), -1);
    return () => cancelAnimation(at);
  }, [still, at]);
  const runs = useAnimatedProps(() => ({ strokeDashoffset: LIGHT - (length + LIGHT) * at.value, strokeOpacity: still ? 0.6 : at.value > 0.02 && at.value < 0.98 ? 1 : 0 }));
  return <Drawn d={d} stroke={color} strokeWidth={THICK} strokeLinecap="round" fill="none" strokeDasharray={still ? [length * 0.5, length * 2] : [LIGHT, length * 3]} animatedProps={runs} />;
}

const styles = StyleSheet.create({
  words: { height: 20, marginTop: 5 },
  word: { position: 'absolute', top: 0 },
  first: { left: 0, textAlign: 'left' },
  last: { right: 0, textAlign: 'right' },
});
