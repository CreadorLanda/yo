import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';

import { Arrive, Lands, TRICK, type From } from '@/components/play/card-motion';
import { cardHeight, MakaCardView } from '@/components/play/maka-card';
import { useTable, useTableStyles } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Springs } from '@/constants/motion';
import { PlayColors, Radii, Spacing, Typography } from '@/constants/theme';
import type { MakaCard, MakaView } from '@/data/api/play';
import type { TableColors } from '@/data/play-theme';
import { t } from '@/i18n';

/** What is in the middle of the table of Maka, and what happens there. */

/** How large the ring round a pile of cards this wide is. */
export const ringOf = (card: number) => cardHeight(card) * 1.24;
/** How long the pile keeps a card that was covered. */
const KEPT = 3;

/** A card lies with a turn of its own, so it does not shift when covered. */
export const tiltOf = (card: number) => ((card * 37) % 15) - 7;

/**
 * The last cards played, the newest landing on the others with a turn of its
 * own. Round them the way the game goes, in the colour to follow.
 */
export function Pile({ view, size, from, lands, spins, still, over }: {
  view: MakaView;
  size: number;
  /** Where the newest one comes from, off the middle of the pile. */
  from?: From;
  /** When it lands, if my hand is bringing it. */
  lands?: number;
  /** How far it turns on the way. */
  spins: number;
  still: boolean;
  over: boolean;
}) {
  const styles = useTableStyles(make);
  const [stack, setStack] = useState<{ card: MakaCard; seq: number }[]>([{ card: view.top, seq: 0 }]);
  if (stack[stack.length - 1].card.id !== view.top.id) setStack([...stack.slice(1 - KEPT), { card: view.top, seq: view.event.seq }]);
  const ring = ringOf(size);
  const last = stack[stack.length - 1];
  const strong = !/^\d$/.test(last.card.value);
  const color = PlayColors.force[view.color].face;
  return (
    <View testID="maka-pile" style={{ width: ring, height: ring, alignItems: 'center', justifyContent: 'center' }}>
      <Direction size={ring} color={color} dir={view.dir} runs={!still && !over} at={lands} lands={last.seq ? TRICK.flies - 80 : 0} />
      {last.seq && !still ? <Burst key={last.seq} at={lands} size={ring} color={color} strong={strong} /> : null}
      {stack.map(({ card, seq }) => (
        <View key={`${card.id} ${seq}`} style={styles.at}>
          <Landed at={card.id === view.top.id ? lands : undefined} from={seq && !still ? from : undefined} spin={spins} high={/^\d$/.test(card.value) ? 0.16 : 0.6}>
            <View style={{ transform: [{ rotate: `${tiltOf(card.id)}deg` }] }}>
              <MakaCardView card={card} width={size} />
            </View>
          </Landed>
        </View>
      ))}
    </View>
  );
}

/** Brought by my hand, or on its way from someone else. It stays what it was when it came. */
function Landed({ at, from, spin, high, children }: { at?: number; from?: From; spin: number; high: number; children: ReactNode }) {
  const [first] = useState(at);
  return first ? <Lands at={first}>{children}</Lands> : <Arrive from={from} spin={spin} high={high}>{children}</Arrive>;
}

/** Until a card lands: what is left of its way when my hand brings it, and all of it otherwise. */
const until = (at: number | undefined, whole: number) => (at ? Math.max(0, at - TRICK.flies + whole - Date.now()) : whole);

/** A ring of the colour that goes out from under a card as it lands. A strong one is felt further. */
function Burst({ at, size, color, strong }: { at?: number; size: number; color: string; strong: boolean }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(until(at, TRICK.flies - 90), withTiming(1, { duration: strong ? 620 : 420, easing: Easing.out(Easing.cubic) }));
    // Once, with its card.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const grows = strong ? 0.62 : 0.3;
  const style = useAnimatedStyle(() => ({
    opacity: p.value === 0 ? 0 : (strong ? 0.55 : 0.34) * (1 - p.value),
    transform: [{ scale: 0.7 + (0.3 + grows) * p.value }],
  }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: size, backgroundColor: color }, style]} />;
}

/** Once round takes this long. */
const ROUND = 11_000;

/** The arrows go round the way the game does, and turn over like a coin when that changes. */
function Direction({ at, size, color, dir, runs, lands }: { at?: number; size: number; color: string; dir: 1 | -1; runs: boolean; lands: number }) {
  const spin = useSharedValue(0);
  const side = useSharedValue<number>(dir);
  useEffect(() => {
    side.value = withDelay(until(at, lands), withSpring(dir, Springs.pop));
    // Set off again from where it is, the other way.
    spin.value = runs ? withRepeat(withTiming(spin.value + 360 * dir, { duration: ROUND, easing: Easing.linear }), -1) : spin.value;
    // `lands` is how long the card that does it takes, and no reason to turn by itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dir, runs, spin, side]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value}deg` }, { scaleX: side.value }] }));
  // The colour before stays under the new one while it comes.
  const [colors, setColors] = useState([color]);
  if (colors[colors.length - 1] !== color) setColors([colors[colors.length - 1], color]);
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      {colors.map((c, i) => (
        <Animated.View key={c} entering={i ? FadeIn.delay(lands).duration(160) : undefined} style={StyleSheet.absoluteFill}>
          <Arrows size={size} color={c} />
        </Animated.View>
      ))}
    </Animated.View>
  );
}

/** Two arcs with a gap each, and an arrow in each gap, clockwise. */
export function Arrows({ size, color, thick = 5 }: { size: number; color: string; thick?: number }) {
  const c = size / 2;
  const r = c - 7 * (thick / 5);
  const at = (deg: number) => {
    const a = (deg * Math.PI) / 180;
    return [c + r * Math.cos(a), c + r * Math.sin(a)] as const;
  };
  const arc = (from: number, to: number) => {
    const [x0, y0] = at(from);
    const [x1, y1] = at(to);
    return `M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1}`;
  };
  return (
    <Svg width={size} height={size}>
      <G stroke={color} strokeWidth={thick} fill="none" strokeLinecap="round">
        <Path d={arc(14, 166)} />
        <Path d={arc(194, 346)} />
      </G>
      {[0, 180].map((deg) => {
        const [x, y] = at(deg);
        return <Path key={deg} d="M-7 -5 L0 6 L7 -5 Z" transform={`translate(${x} ${y}) rotate(${deg}) scale(${thick / 5})`} fill={color} stroke={color} strokeWidth={2} strokeLinejoin="round" />;
      })}
    </Svg>
  );
}

/** The cards still to come. When there is nothing else to do its top one calls for the finger, and it lifts with it. */
export function Deck({ size, count, can, must, waiting, still, onPress }: {
  size: number;
  count: number;
  can: boolean;
  /** Nothing in the hand can be played. */
  must: boolean;
  /** One was asked for and is not here yet. */
  waiting: boolean;
  still: boolean;
  onPress: () => void;
}) {
  const styles = useTableStyles(make);
  const c = useTable();
  const lift = useSharedValue(0);
  const calls = must && can && !waiting;
  useEffect(() => {
    lift.value = waiting
      ? withSpring(1, Springs.pop)
      : calls && !still
        ? withRepeat(withSequence(withDelay(500, withTiming(0.55, { duration: 260, easing: Easing.out(Easing.quad) })), withTiming(0, { duration: 320, easing: Easing.in(Easing.quad) })), -1)
        : withSpring(0, Springs.settle);
  }, [waiting, calls, still, lift]);
  const top = useAnimatedStyle(() => ({ transform: [{ translateY: -12 * lift.value }, { rotate: `${-4 * lift.value}deg` }] }));
  return (
    <Pressable
      onPress={onPress}
      disabled={!can || waiting}
      hitSlop={8}
      style={({ pressed }) => [styles.deck, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={t('play.draw_card')}
      aria-disabled={!can || waiting}
    >
      <View>
        <View style={[styles.at, { transform: [{ translateX: -4 }, { translateY: 4 }] }]}>
          <MakaCardView width={size} dim />
        </View>
        <View style={styles.at}>
          <MakaCardView width={size} />
        </View>
        <Animated.View style={top}>
          <MakaCardView width={size} />
          {calls ? <View style={[styles.call, { borderColor: c.gold, borderRadius: size * 0.1 + 3 }]} /> : null}
        </Animated.View>
      </View>
      <Text style={[styles.under, can && styles.underOn]} numberOfLines={1}>
        {can ? t('play.draw_card') : String(count)}
      </Text>
    </Pressable>
  );
}

export type Mark = { key: number; says?: string; icon?: 'ban'; x: number; y: number; after: number; fill: string; ink: string };

/** The room a stamp has round its middle. */
export const STAMP = { w: 180, h: 52 };

/** What was just done to someone, stamped on them for a moment. */
export function Stamp({ mark: { says, icon, x, y, after, fill, ink } }: { mark: Mark }) {
  const styles = useTableStyles(make);
  const p = useSharedValue(0);
  const off = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(after, withSpring(1, Springs.pop));
    off.value = withDelay(after + 1150, withTiming(1, { duration: 220, easing: Easing.in(Easing.quad) }));
    // Once: the next one is another stamp.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, p.value * 2) * (1 - off.value),
    transform: [{ translateY: -14 * off.value }, { rotate: `${-6 * p.value}deg` }, { scale: 2 - p.value }],
  }));
  return (
    <Animated.View testID="maka-stamp" pointerEvents="none" style={[styles.stamp, { left: x - STAMP.w / 2, top: y - STAMP.h / 2 }, style]}>
      <View style={[styles.pill, { backgroundColor: fill }]}>
        {icon ? <Ionicons name={icon} size={30} color={ink} /> : <Text style={[styles.says, { color: ink }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>{says}</Text>}
      </View>
    </Animated.View>
  );
}

const make = (c: TableColors) => StyleSheet.create({
  at: { position: 'absolute' },
  deck: { alignItems: 'center', gap: Spacing.sm },
  pressed: { opacity: 0.85 },
  call: { position: 'absolute', left: -3, right: -3, top: -3, bottom: -3, borderWidth: 3 },
  under: { ...Typography.micro, color: c.soft, textAlign: 'center' },
  underOn: { color: c.text, fontWeight: '700' },
  stamp: { position: 'absolute', zIndex: 3000, width: STAMP.w, height: STAMP.h, alignItems: 'center', justifyContent: 'center' },
  pill: { minWidth: 58, height: '100%', paddingHorizontal: Spacing.md, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  says: { ...Typography.h2, fontWeight: '800' },
});
