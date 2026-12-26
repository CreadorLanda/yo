import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { useTable } from '@/components/play/table-theme';
import { Springs } from '@/constants/motion';
import { PlayColors } from '@/constants/theme';
import { useSize } from '@/hooks/use-size';

const Drawn = Animated.createAnimatedComponent(Path);
const THICK = 3.4;
/** How far the slack part hangs, and how many waves there are in it. */
const SWAY = 5;

/**
 * How much of something has come, as a thread that is pulled tight from the
 * left: gold as far as it goes, with a knot at its end, and tied when all of it
 * is there.
 */
export function ProgressThread({ at, w, h }: { /** 0 to 1. */ at: number; /** All there is, when it is not said. */ w?: number; h: number }) {
  const c = useTable();
  const room = useSize(w === undefined ? undefined : { w, h });
  const width = room.size.w;
  const p = useSharedValue(at);
  useEffect(() => {
    p.value = withTiming(at, { duration: 260 });
  }, [at, p]);
  const tied = useSharedValue(0);
  const whole = at >= 1;
  useEffect(() => {
    if (whole) tied.value = withSpring(1, Springs.pop);
  }, [whole, tied]);

  const { path, length } = useMemo(() => {
    const inner = Math.max(0, width - THICK * 4);
    const waves = Math.max(1, Math.round(inner / 46));
    const step = inner / waves;
    const mid = h / 2;
    let d = `M${THICK * 2} ${mid}`;
    for (let i = 0; i < waves; i++) d += `q${step / 2} ${i % 2 ? -SWAY : SWAY} ${step} 0`;
    // Near enough for a wave this shallow.
    return { path: d, length: inner * 1.012 };
  }, [width, h]);
  const inked = useAnimatedProps(() => ({ strokeDashoffset: (length + THICK) * (1 - p.value) }));
  const size = THICK * 3;
  const knot = useAnimatedStyle(() => ({ transform: [{ translateX: THICK * 2 + (width - THICK * 4) * p.value - size / 2 }, { rotate: '45deg' }, { scale: 0.86 + 0.34 * tied.value }] }));
  return (
    <View ref={room.ref} onLayout={room.onLayout} aria-hidden importantForAccessibility="no-hide-descendants" style={w === undefined ? { height: h, alignSelf: 'stretch' } : { width: w, height: h }}>
      {width > 0 ? (
        <>
          <Svg width={width} height={h} style={StyleSheet.absoluteFill}>
            <Path d={path} stroke={c.line} strokeWidth={THICK * 0.7} strokeLinecap="round" fill="none" />
            <Drawn d={path} stroke={PlayColors.gold} strokeWidth={THICK} strokeLinecap="round" fill="none" strokeDasharray={[length + THICK, length + THICK]} animatedProps={inked} />
          </Svg>
          <Animated.View style={[styles.knot, { top: h / 2 - size / 2, width: size, height: size }, knot]} />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  knot: { position: 'absolute', left: 0, borderRadius: 2, backgroundColor: PlayColors.gold, borderWidth: 1.2, borderColor: PlayColors.goldInk },
});
