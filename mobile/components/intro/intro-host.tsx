import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolateColor,
  runOnJS,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { ScreenSafeArea } from '@/components/ui/screen-safe-area';
import { ScrollView, SheetModal } from '@/components/ui/sheet';
import { SheetGlass } from '@/components/ui/sheet-glass';
import { Text } from '@/components/ui/text';
import { Springs } from '@/constants/motion';
import { IntroHues, PlayColors, Radii, Spacing, Typography } from '@/constants/theme';
import { getCurrentUser } from '@/data/auth-store';
import type { IntroCard, IntroDeck, IntroOffer } from '@/data/intro-cards';
import { closeIntro, useIntro } from '@/data/intro-store';
import { withAlpha } from '@/data/theme-model';
import { useLast } from '@/hooks/use-last';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

import { STAGE_H, STAGE_W, useScene, type Prop } from './scenes';

/** On a tablet or in a browser the cards stop growing here. */
const WIDEST = 560;

/**
 * The cards that welcome somebody, or say what is new: one sheet, pulled down
 * like any other, whose cards go by with the finger or the button. Mounted once
 * at the root, like the sheet that explains a badge.
 */
export function IntroHost() {
  const asked = useIntro();
  const offer = useLast(asked);
  /** Opens once the sheet has left: an iPhone opens nothing over a window that is still up. */
  const next = useRef<IntroCard['go']>(undefined);
  if (!offer) return null;
  return (
    <SheetModal
      visible={asked != null}
      onRequestClose={() => void closeIntro()}
      onGone={() => {
        const to = next.current;
        next.current = undefined;
        if (to) router.push(to);
      }}
    >
      <Pressable style={styles.away} onPress={() => void closeIntro()} accessibilityRole="button" accessibilityLabel={t('common.close')} />
      <Cards
        key={`${offer.deck}${offer.cards.length}`}
        offer={offer}
        onGo={(to) => {
          next.current = to;
          void closeIntro();
        }}
      />
    </SheetModal>
  );
}

function Cards({ offer: { deck, cards }, onGo }: { offer: IntroOffer; onGo: (to: IntroCard['go']) => void }) {
  const { colors } = useTheme();
  const still = useReduceMotion();
  const screen = useWindowDimensions();
  const w = Math.min(screen.width, WIDEST);
  const stage = Math.round(Math.max(150, Math.min(250, screen.height * 0.29)));

  const x = useSharedValue(0);
  const list = useAnimatedRef<Animated.ScrollView>();
  const [page, setPage] = useState(0);
  const card = cards[page];
  const last = page === cards.length - 1;

  const onScroll = useAnimatedScrollHandler((e) => {
    x.value = e.contentOffset.x / w;
  });
  useAnimatedReaction(
    () => Math.max(0, Math.min(cards.length - 1, Math.round(x.value))),
    (now, was) => {
      if (was !== null && now !== was) runOnJS(setPage)(now);
    },
  );

  const at = cards.map((_, i) => i);
  const from = cards.map((c) => IntroHues[c.hue].from);
  const many = cards.length > 1;
  const ground = useAnimatedStyle(() => ({ backgroundColor: many ? interpolateColor(x.value, at, from) : from[0] }));

  const forward = () => {
    if (last) void closeIntro();
    else list.current?.scrollTo({ x: (page + 1) * w, animated: !still });
  };

  return (
    <ScreenSafeArea edges={['bottom']} style={[styles.sheet, { width: w, maxHeight: screen.height * 0.94 }]}>
      <SheetGlass color={colors.surface} />
      {cards.map((c, i) => (
        <Wash key={c.id} hue={c.hue} i={i} x={x} h={stage + 90} />
      ))}

      <Animated.ScrollView
        ref={list}
        horizontal
        pagingEnabled
        bounces={false}
        overScrollMode="never"
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        style={styles.pages}
      >
        {cards.map((c, i) => (
          <Card key={c.id} deck={deck} card={c} i={i} x={x} w={w} stage={stage} on={i === page} still={still} />
        ))}
      </Animated.ScrollView>

      <View style={styles.foot}>
        {many ? (
          <View style={styles.dots} accessible accessibilityLabel={t('intro.of', { n: page + 1, total: cards.length })}>
            {cards.map((c, i) => (
              <Dot key={c.id} i={i} x={x} on={IntroHues[c.hue].from} off={withAlpha(colors.text, 0.22)} />
            ))}
          </View>
        ) : null}
        <Pressable onPress={forward} accessibilityRole="button">
          <Animated.View style={[styles.primary, ground]}>
            <Text style={[styles.primaryText, { color: IntroHues[card.hue].ink }]}>{last ? t(`intro.${deck}.done`) : t('intro.next')}</Text>
          </Animated.View>
        </Pressable>
        <View style={styles.second}>
          {card.go ? (
            <Pressable onPress={() => onGo(card.go)} style={styles.secondary} accessibilityRole="button">
              <Text style={[styles.secondaryText, { color: colors.primary }]}>{t(`intro.${deck}.${card.id}.go`)}</Text>
              <Ionicons name="chevron-forward" size={15} color={colors.primary} />
            </Pressable>
          ) : last ? null : (
            <Pressable onPress={() => void closeIntro()} style={styles.secondary} accessibilityRole="button">
              <Text style={[styles.secondaryText, { color: colors.textSecondary }]}>{t('intro.skip')}</Text>
            </Pressable>
          )}
        </View>
      </View>

      <Pressable
        onPress={() => void closeIntro()}
        hitSlop={10}
        style={[styles.close, { backgroundColor: colors.surfaceMuted }]}
        accessibilityRole="button"
        accessibilityLabel={t('common.close')}
      >
        <Ionicons name="close" size={22} color={colors.text} />
      </Pressable>
    </ScreenSafeArea>
  );
}

/** The colour of a card coming down from the top of the sheet, stronger the nearer the card is. */
function Wash({ hue, i, x, h }: { hue: IntroCard['hue']; i: number; x: SharedValue<number>; h: number }) {
  const { isDark } = useTheme();
  const { from, to } = IntroHues[hue];
  const seen = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - Math.abs(x.value - i)) }));
  return (
    <Animated.View pointerEvents="none" style={[styles.wash, { height: h }, seen]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={`wash${i}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={to} stopOpacity={isDark ? 0.34 : 0.42} />
            <Stop offset="0.55" stopColor={from} stopOpacity={isDark ? 0.16 : 0.1} />
            <Stop offset="1" stopColor={from} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#wash${i})`} />
      </Svg>
    </Animated.View>
  );
}

function Dot({ i, x, on, off }: { i: number; x: SharedValue<number>; on: string; off: string }) {
  const style = useAnimatedStyle(() => {
    const here = Math.max(0, 1 - Math.abs(x.value - i));
    return { width: 7 + here * 17, backgroundColor: interpolateColor(here, [0, 1], [off, on]) };
  });
  return <Animated.View style={[styles.dot, style]} />;
}

function Card({ deck, card, i, x, w, stage, on, still }: {
  deck: IntroDeck;
  card: IntroCard;
  i: number;
  x: SharedValue<number>;
  w: number;
  stage: number;
  on: boolean;
  still: boolean;
}) {
  const { colors } = useTheme();
  const hue = IntroHues[card.hue];
  const s = Math.min(stage / STAGE_H, (w - Spacing.lg * 2) / STAGE_W);
  const things = useScene(deck, card, s);
  const name = getCurrentUser()?.display_name?.trim();

  // One clock for the whole scene. It runs only while the card is in front.
  const clock = useSharedValue(0);
  useEffect(() => {
    if (!on || still) return;
    clock.value = withRepeat(withTiming(clock.value + 1, { duration: 5600, easing: Easing.linear }), -1);
    return () => cancelAnimation(clock);
  }, [on, still, clock]);

  const chip = card.id === 'hello' && name ? t('intro.welcome.hello.chip', { name }) : t(deck === 'news' ? 'intro.news.chip' : `intro.welcome.${card.id}.chip`);
  const ring = 188 * s;
  return (
    <View
      style={{ width: w }}
      accessibilityElementsHidden={!on}
      importantForAccessibility={on ? 'auto' : 'no-hide-descendants'}
      aria-hidden={!on}
    >
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.card}>
        <View style={{ width: STAGE_W * s, height: STAGE_H * s, marginTop: Spacing.lg }}>
          <View style={[StyleSheet.absoluteFill, styles.middle]}>
            <Svg width={ring + 40 * s} height={ring + 40 * s} viewBox="0 0 228 228">
              <Circle cx={114} cy={114} r={112} fill={withAlpha(hue.to, 0.1)} />
              <Circle cx={114} cy={114} r={93} fill={withAlpha(hue.from, 0.13)} stroke={withAlpha(hue.to, 0.5)} strokeWidth={1.6} />
              <Circle cx={18} cy={62} r={4} fill={withAlpha(hue.to, 0.8)} />
              <Circle cx={206} cy={178} r={5} fill={withAlpha(hue.from, 0.6)} />
              <Circle cx={196} cy={36} r={2.6} fill={withAlpha(hue.from, 0.7)} />
              <Circle cx={40} cy={196} r={3} fill={withAlpha(hue.to, 0.7)} />
            </Svg>
          </View>
          {things.map((thing, n) => (
            <Thing key={n} thing={thing} n={n} i={i} x={x} s={s} clock={clock} enters={i === 0 && !still} />
          ))}
        </View>

        <View style={[styles.chip, { borderColor: hue.from, backgroundColor: colors.surface }]}>
          <Text style={[styles.chipLabel, { color: colors.text }]} numberOfLines={1}>
            {chip}
          </Text>
        </View>
        <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
          {t(`intro.${deck}.${card.id}.title`)}
        </Text>
        <Text style={[styles.body, { color: colors.textSecondary }]}>{t(`intro.${deck}.${card.id}.body`)}</Text>
      </ScrollView>
    </View>
  );
}

/** One thing of a scene: it comes in on the first card, floats a little, and moves with the finger by how near it is. */
function Thing({ thing: { x: cx, y: cy, w, h, turn = 0, near, flat, what }, n, i, x, s, clock, enters }: {
  thing: Prop;
  n: number;
  i: number;
  x: SharedValue<number>;
  s: number;
  clock: SharedValue<number>;
  enters: boolean;
}) {
  const come = useSharedValue(enters ? 0 : 1);
  useEffect(() => {
    if (enters) come.value = withDelay(140 + n * 70, withSpring(1, Springs.pop));
  }, [enters, come, n]);
  const style = useAnimatedStyle(() => {
    const a = clock.value * 2 * Math.PI + n * 1.7;
    return {
      opacity: Math.min(1, come.value * 1.6),
      transform: [
        { translateX: (i - x.value) * near * 96 * s },
        { translateY: Math.sin(a) * near * 5 * s },
        { rotate: `${turn + Math.cos(a) * near * 1.4}deg` },
        { scale: 0.6 + come.value * 0.4 },
      ],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.thing,
        { left: (cx - w / 2) * s, top: (cy - h / 2) * s, width: w * s, height: h * s },
        flat ? { borderRadius: flat * s, boxShadow: `0 ${6 * s}px ${16 * s}px ${withAlpha(PlayColors.clothShade, 0.28)}` } : null,
        style,
      ]}
    >
      {what}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  away: { flex: 1 },
  sheet: { alignSelf: 'center', overflow: 'hidden', borderTopLeftRadius: Radii.xl, borderTopRightRadius: Radii.xl, paddingBottom: Spacing.sm },
  wash: { position: 'absolute', top: 0, left: 0, right: 0 },
  close: {
    position: 'absolute',
    top: Spacing.lg,
    right: Spacing.lg,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pages: { flexGrow: 0, flexShrink: 1 },
  card: { alignItems: 'center', paddingHorizontal: Spacing.xl, paddingBottom: Spacing.sm },
  middle: { alignItems: 'center', justifyContent: 'center' },
  thing: { position: 'absolute' },
  chip: { marginTop: Spacing.xs, paddingHorizontal: Spacing.md, paddingVertical: 6, borderRadius: Radii.pill, borderWidth: 1.5, maxWidth: 280 },
  chipLabel: { ...Typography.bodyStrong },
  title: { ...Typography.h2, textAlign: 'center', marginTop: Spacing.md },
  body: { ...Typography.body, textAlign: 'center', marginTop: Spacing.sm },
  foot: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.md },
  dots: { flexDirection: 'row', alignSelf: 'center', alignItems: 'center', gap: 6, marginBottom: Spacing.lg },
  dot: { height: 7, borderRadius: 4 },
  primary: { height: 52, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.lg },
  primaryText: { ...Typography.bodyStrong },
  second: { minHeight: 46, justifyContent: 'center' },
  secondary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: Spacing.md },
  secondaryText: { ...Typography.bodyStrong },
});
