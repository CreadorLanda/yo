import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useDerivedValue, type DerivedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { useTable } from '@/components/play/table-theme';
import { PlayColors } from '@/constants/theme';
import { hemPath, strip, type Hem as HemShape } from '@/data/cloth-shape';
import { mix } from '@/data/color-math';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** How far inside its edge the line of diamonds runs. */
const INSIDE = 6;
/**
 * Two dashes laid over each other, one short and wide and one long and thin,
 * make a stepped diamond, as a loom does; and it follows any edge for nothing.
 */
const DIAMOND = { every: 8, wide: { on: 1.5, width: 3.9 }, long: { on: 3.8, width: 1.5 } };
/** It finishes the edge; the word is what is read. */
const FAINT = 0.6;
const dash = (on: number) => ({ strokeDasharray: `${on} ${DIAMOND.every - on}`, strokeDashoffset: on / 2 });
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
 * shape, its edge. From back to front: the shadow it throws, the cloth in the
 * theme's colour, and one line of diamonds along its edge.
 */
export function Hem({ hem, progress, w, h, up = false }: Props) {
  const c = useTable();
  const line = mix(c.main, c.mainInk, FAINT);
  const height = strip(w, { ax: 0, ay: 0, m: 0 }).height;

  const drawn = useDerivedValue(() => {
    const now = hem.value;
    const { top } = strip(w, now);
    // Turned over, the strip lies as far from the bottom as it did from the top.
    const [flip, lift] = up ? [top + height, 0] : [undefined, top];
    const inner = { ...now, ay: now.ay - INSIDE * Math.hypot(1, now.m) };
    return { top, edge: hemPath(w, now, flip, lift), band: hemPath(w, inner, flip, lift).line };
  });

  const area = useAnimatedProps(() => ({ d: drawn.value.edge.area }));
  const shadow = useAnimatedProps(() => ({ d: drawn.value.edge.area, fillOpacity: SHADOW * Math.min(1, progress.value * 7) }));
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
          <AnimatedPath animatedProps={area} fill={c.main} />
          <AnimatedPath animatedProps={band} fill="none" stroke={line} strokeWidth={DIAMOND.wide.width} {...dash(DIAMOND.wide.on)} />
          <AnimatedPath animatedProps={band} fill="none" stroke={line} strokeWidth={DIAMOND.long.width} {...dash(DIAMOND.long.on)} />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { position: 'absolute', top: 0, left: 0, right: 0 },
  strip: { position: 'absolute', top: 0, left: 0 },
});
