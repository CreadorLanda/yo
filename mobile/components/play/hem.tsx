import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useDerivedValue, type DerivedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { useTable } from '@/components/play/table-theme';
import { PlayColors } from '@/constants/theme';
import { hemPath, strip, type Hem as HemShape } from '@/data/cloth-shape';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** The woven band lies inside the cloth, along its edge. */
const BAND = 7.5;
const FRINGE = 17;
const SHADOW = 0.17;

type Props = {
  hem: DerivedValue<HemShape>;
  /** 0 at rest, 1 when it covers everything. */
  progress: DerivedValue<number>;
  w: number;
  h: number;
  /** The cloth comes up from below instead of down from above. */
  up?: boolean;
};

/**
 * The cloth itself: a plain block, and below it a low strip with what changes
 * shape, its edge. From back to front: the shadow it throws, the fringe, the
 * cloth, and the woven band, gold and ink by turns.
 */
export function Hem({ hem, progress, w, h, up = false }: Props) {
  const c = useTable();
  const height = strip(w, { ax: 0, ay: 0, m: 0 }).height;

  const drawn = useDerivedValue(() => {
    const now = hem.value;
    const { top } = strip(w, now);
    // Turned over, the strip lies as far from the bottom as it did from the top.
    const [flip, lift] = up ? [top + height, 0] : [undefined, top];
    // Half the band further in, so that the band ends at the edge.
    const inner = { ...now, ay: now.ay - (BAND / 2) * Math.hypot(1, now.m) };
    return { top, edge: hemPath(w, now, flip, lift), band: hemPath(w, inner, flip, lift).line };
  });

  const area = useAnimatedProps(() => ({ d: drawn.value.edge.area }));
  const shadow = useAnimatedProps(() => ({ d: drawn.value.edge.area, fillOpacity: SHADOW * Math.min(1, progress.value * 7) }));
  const line = useAnimatedProps(() => ({ d: drawn.value.edge.line }));
  const band = useAnimatedProps(() => ({ d: drawn.value.band }));

  const stripAt = useAnimatedStyle(() => ({ transform: [{ translateY: up ? h - drawn.value.top - height : drawn.value.top }] }));
  // One point of overlap: two edges that only touch let a thread of light in.
  const blockAt = useAnimatedStyle(() => ({ transform: [{ translateY: up ? h - drawn.value.top - 1 : drawn.value.top + 1 - 2 * h }] }));

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} aria-hidden>
      <Animated.View style={[styles.block, { height: 2 * h, backgroundColor: c.main }, blockAt]} />
      <Animated.View style={[styles.strip, { width: w, height }, stripAt]}>
        <Svg width={w} height={height}>
          <AnimatedPath animatedProps={shadow} fill={PlayColors.clothShade} x={-3} y={up ? -9 : 9} />
          <AnimatedPath animatedProps={line} fill="none" stroke={c.fringe} strokeWidth={FRINGE} strokeDasharray="2.4 3.2" />
          <AnimatedPath animatedProps={area} fill={c.main} />
          <AnimatedPath animatedProps={band} fill="none" stroke={c.gold} strokeWidth={BAND} />
          <AnimatedPath animatedProps={band} fill="none" stroke={c.goldInk} strokeWidth={BAND} strokeDasharray="5 5" />
          <AnimatedPath animatedProps={line} fill="none" stroke={c.goldInk} strokeWidth={1.5} />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { position: 'absolute', top: 0, left: 0, right: 0 },
  strip: { position: 'absolute', top: 0, left: 0 },
});
