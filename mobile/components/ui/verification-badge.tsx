import { useEffect, useId } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  ClipPath,
  Defs,
  G,
  LinearGradient,
  Path,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

import { BadgeHues } from '@/constants/theme';
import { openBadgeSheet } from '@/data/badge-sheet-store';
import type { BadgeKind } from '@/data/verification';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { t } from '@/i18n';

export { badgeKind, type BadgeKind } from '@/data/verification';

/** Explains what a badge means, the same sheet from every screen. */
export function explainBadge(kind: BadgeKind, name?: string) {
  openBadgeSheet(kind, name);
}

const AnimatedRect = Animated.createAnimatedComponent(Rect);

// The drop: a circle with one square corner, turned to point up.
const DROP = 'M2.64 2.64H12A9.36 9.36 0 1 1 2.64 12Z';
const HEX = '12,1.6 21,6.8 21,17.2 12,22.4 3,17.2 3,6.8';
const CHECK = 'M7.6 12.4l3 3 5.8-6';
const ZED = 'M8.6 8.4h6.8l-6.8 7.4h6.8';

type Props = {
  kind: BadgeKind | null | undefined;
  /** Whose badge it is, shown on the sheet a tap opens. */
  name?: string;
  size?: number;
  /**
   * A light that crosses the badge now and then. For the one big badge on a
   * profile or a channel's header, not for every row of a list.
   */
  animated?: boolean;
  /**
   * Tap explains the badge. Off inside a row that is itself pressable,
   * where a nested press target would steal the row's taps.
   */
  interactive?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * A verification badge: a person the team confirmed, a brand, an
 * institution, or ZwoSocial itself. Each has its own shape as well as its
 * own colour, so it still reads for someone who cannot tell the colours
 * apart.
 */
export function VerificationBadge({ kind, name, size = 16, animated = false, interactive = true, style }: Props) {
  if (!kind) return null;
  const label = t(`badges.${kind}.title`);
  const mark = <BadgeArt kind={kind} size={size} animated={animated} />;
  if (!interactive) {
    return (
      <View style={style} accessible accessibilityRole="image" accessibilityLabel={label}>
        {mark}
      </View>
    );
  }
  return (
    <Pressable
      style={style}
      onPress={() => explainBadge(kind, name)}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={t('badges.hint')}>
      {mark}
    </Pressable>
  );
}

function BadgeArt({ kind, size, animated }: { kind: BadgeKind; size: number; animated: boolean }) {
  const hue = BadgeHues[kind];
  // SVG ids are document-wide on the web and per-tree elsewhere; unique
  // either way, and without the colons useId puts in.
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const fill = `bf${uid}`;
  const shine = `bs${uid}`;
  const clip = `bc${uid}`;

  const reduceMotion = useReduceMotion();
  const live = animated && !reduceMotion;
  const sweep = useSharedValue(-14);

  useEffect(() => {
    if (!live) {
      cancelAnimation(sweep);
      sweep.value = -14;
      return;
    }
    sweep.value = withRepeat(
      withDelay(2600, withTiming(30, { duration: 900, easing: Easing.inOut(Easing.quad) })),
      // Twice, for whoever has just come. A shine without an end would keep the whole screen awake.
      2,
      false,
    );
    return () => cancelAnimation(sweep);
  }, [live, sweep]);

  const glint = useAnimatedProps(() => ({ x: sweep.value }));

  const body = (paint: string) => {
    switch (kind) {
      case 'brand':
        return (
          <Rect x={3.36} y={3.36} width={17.28} height={17.28} rx={4.5} fill={paint} transform="rotate(45 12 12)" />
        );
      case 'institution':
        return <Polygon points={HEX} fill={paint} stroke={paint} strokeWidth={1.6} strokeLinejoin="round" />;
      default:
        return (
          <G transform="rotate(45 12 12)">
            <Path d={DROP} fill={paint} />
          </G>
        );
    }
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Defs>
        <LinearGradient id={fill} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={hue.from} />
          <Stop offset="1" stopColor={hue.to} />
        </LinearGradient>
        <RadialGradient id={shine} cx="0.32" cy="0.24" r="0.62">
          <Stop offset="0" stopColor={hue.rim} stopOpacity={0.75} />
          <Stop offset="1" stopColor={hue.rim} stopOpacity={0} />
        </RadialGradient>
        <ClipPath id={clip}>{body('#000')}</ClipPath>
      </Defs>
      {body(`url(#${fill})`)}
      {body(`url(#${shine})`)}
      {live ? (
        <G clipPath={`url(#${clip})`}>
          <AnimatedRect
            animatedProps={glint}
            y={-4}
            width={5}
            height={32}
            fill="#FFFFFF"
            opacity={0.45}
            transform="skewX(-20)"
          />
        </G>
      ) : null}
      {kind === 'official' ? (
        <Path d={ZED} stroke={hue.ink} strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      ) : (
        <Path d={CHECK} stroke={hue.ink} strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      )}
    </Svg>
  );
}
