import Ionicons from '@expo/vector-icons/Ionicons';
import { useIsFocused } from '@react-navigation/native';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { Times } from '@/constants/motion';
import { Radii, Shadows, Sizes, Spacing, Typography } from '@/constants/theme';
import { useActiveLive } from '@/data/active-live';
import { useAppLocked } from '@/data/app-lock';
import { getCurrentUser } from '@/data/auth-store';
import { useDialog } from '@/data/dialog-store';
import { inSight, placeTip, tipsDue, type Box, type GuideScreen, type Tip } from '@/data/guide-model';
import { guideNow, loadGuide, setTips, tipShown, useGuide } from '@/data/guide-store';
import { useInCall, useIncomingCall } from '@/data/incoming-call';
import { useIntro } from '@/data/intro-store';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useStableCallback } from '@/hooks/use-stable-callback';
import { useTermsGate } from '@/hooks/use-terms-gate';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

type Measured = { measureInWindow: (say: (x: number, y: number, width: number, height: number) => void) => void };
const spots = new Map<string, Measured>();
const refs = new Map<string, (at: unknown) => void>();

/** The button that a tip speaks of: `<Pressable ref={tipSpot('voice')}>`. */
export function tipSpot(id: string): (at: unknown) => void {
  let ref = refs.get(id);
  if (!ref) {
    ref = (at) => {
      if (at) spots.set(id, at as Measured);
      else spots.delete(id);
    };
    refs.set(id, ref);
  }
  return ref;
}

const boxOf = (what: Measured | null | undefined): Promise<Box | null> =>
  new Promise((done) => {
    if (!what?.measureInWindow) return done(null);
    what.measureInWindow((x, y, width, height) => done({ x, y, width, height }));
  });

/** Time for a screen to come in, and for whoever opened it to look at it first. */
const SETTLE_MS = 1100;
/** How often what is on the screen is looked at: a tip follows its button, and waits for one that is scrolled to. */
const LOOK_MS = 450;

/**
 * The tips of a screen, over it and last in it. They cover nothing that is being
 * done: only the words take a touch, and everything around them works. None is
 * shown over a question, a lock, a call or a live.
 *
 * `not`: tips that make no sense now. `ready`: false while something else is due first.
 */
export function Tips({ screen, busy = false, not, ready }: { screen: GuideScreen; busy?: boolean; not?: readonly string[]; ready?: () => boolean }) {
  const { colors } = useTheme();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const still = useReduceMotion();
  const kept = useGuide();
  const quietNow = useQuiet() && !busy;
  const root = useRef<View>(null);
  const shown = useRef(0);
  const [on, setOn] = useState<{ tip: Tip; box: Box | null } | null>(null);
  const [words, setWords] = useState<{ width: number; height: number } | null>(null);

  useEffect(() => void loadGuide(), []);

  /** What there is to say now, and where. Null when it is no longer there. */
  const find = useStableCallback(async (tip: Tip): Promise<{ box: Box | null } | null> => {
    if (not?.includes(tip.id)) return null;
    if (!tip.spot) return { box: null };
    const [box, ground] = await Promise.all([boxOf(spots.get(tip.id)), boxOf(root.current)]);
    if (!box || !ground) return null;
    const here = { ...box, x: box.x - ground.x, y: box.y - ground.y };
    return inSight(here, { ...window, height: ground.height, top: 0, bottom: 0 }) ? { box: here } : null;
  });
  const look = useStableCallback(async (alive: () => boolean) => {
    if (on) {
      const at = await find(on.tip);
      if (!alive()) return;
      if (!at) setOn(null);
      else if (at.box && on.box && (Math.abs(at.box.x - on.box.x) > 1 || Math.abs(at.box.y - on.box.y) > 1)) setOn({ tip: on.tip, box: at.box });
      return;
    }
    const now = guideNow();
    if (!now || (ready && !ready())) return;
    for (const tip of tipsDue(screen, now, getCurrentUser()?.created_at, Date.now(), shown.current)) {
      const at = await find(tip);
      if (!alive()) return;
      if (!at) continue;
      shown.current += 1;
      setWords(null);
      setOn({ tip, box: at.box });
      // Written down as it comes up: seen once is seen, also by whoever closes the app on it.
      void tipShown(tip.id);
      AccessibilityInfo.announceForAccessibility(t(`guide.tip.${tip.id}`));
      return;
    }
  });

  const due = !!on || (!!kept && tipsDue(screen, kept, getCurrentUser()?.created_at, Date.now(), shown.current).length > 0);
  useEffect(() => {
    if (!quietNow) {
      setOn(null);
      return;
    }
    if (!due) return;
    let alive = true;
    let every: ReturnType<typeof setInterval> | undefined;
    const first = setTimeout(() => {
      void look(() => alive);
      every = setInterval(() => void look(() => alive), LOOK_MS);
    }, on ? 0 : SETTLE_MS);
    return () => {
      alive = false;
      clearTimeout(first);
      clearInterval(every);
    };
    // Between one tip and the next there is the same moment as before the first.
  }, [quietNow, due, on?.tip.id, look]);
  // Another visit to the screen begins again.
  useEffect(() => {
    if (quietNow) return;
    const later = setTimeout(() => (shown.current = 0), 3000);
    return () => clearTimeout(later);
  }, [quietNow]);

  // What it speaks of was just done.
  const told = on?.tip.id;
  const width = Math.min(336, window.width - 2 * Spacing.lg);
  const place = on && words ? placeTip(on.box, { width, height: words.height }, { ...window, top: insets.top, bottom: insets.bottom }, on.tip.high) : null;
  const ink = colors.onPrimary;
  return (
    <View ref={root} collapsable={false} pointerEvents="box-none" style={styles.over}>
      {on?.box && place ? <Ring box={on.box} round={!!on.tip.round} still={still} color={colors.primary} /> : null}
      {on ? (
        <Animated.View
          key={told}
          entering={FadeIn.duration(still ? 0 : 220)}
          exiting={FadeOut.duration(still ? 0 : Times.leave)}
          onLayout={(e) => setWords({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
          style={[styles.words, { width, backgroundColor: colors.primary }, place ? { left: place.left, top: place.top } : styles.unplaced]}
        >
          {place?.arrow ? <View style={[styles.arrow, { backgroundColor: colors.primary, left: place.arrow.x - ARROW / 2 }, place.arrow.under ? styles.arrowUnder : styles.arrowOver]} /> : null}
          <View style={styles.line}>
            <Text style={[styles.text, { color: ink }]}>{t(`guide.tip.${on.tip.id}`)}</Text>
            <Pressable
              onPress={() => {
                shown.current = Infinity;
                setOn(null);
              }}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={t('guide.skip')}
            >
              <Ionicons name="close" size={20} color={ink} />
            </Pressable>
          </View>
          <View style={styles.foot}>
            <Pressable
              onPress={() => {
                setTips(false);
                setOn(null);
              }}
              hitSlop={6}
              style={styles.never}
              accessibilityRole="button"
            >
              <Text style={[styles.neverText, { color: ink }]}>{t('guide.never')}</Text>
            </Pressable>
            <Pressable onPress={() => setOn(null)} style={({ pressed }) => [styles.got, { backgroundColor: ink }, pressed && styles.pressed]} accessibilityRole="button">
              <Text style={[styles.gotText, { color: colors.primary }]}>{t('guide.got')}</Text>
            </Pressable>
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}

function useQuiet(): boolean {
  const focused = useIsFocused();
  const terms = useTermsGate();
  const locked = useAppLocked();
  const asked = useDialog();
  const ringing = useIncomingCall();
  const inCall = useInCall();
  const live = useActiveLive();
  const intro = useIntro();
  return focused && !terms && !locked && !asked && !ringing && !inCall && !live && !intro;
}

function Ring({ box, round, still, color }: { box: Box; round: boolean; still: boolean; color: string }) {
  const beat = useSharedValue(0);
  useEffect(() => {
    beat.value = still ? 0 : withRepeat(withTiming(1, { duration: 1400 }), -1);
  }, [beat, still]);
  const wave = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - beat.value), transform: [{ scale: 1 + beat.value * 0.22 }] }));
  const at = { left: box.x - 4, top: box.y - 4, width: box.width + 8, height: box.height + 8, borderRadius: round ? (Math.min(box.width, box.height) + 8) / 2 : Radii.lg + 4, borderColor: color };
  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.ring, at, wave]} />
      <View pointerEvents="none" style={[styles.ring, at]} />
    </>
  );
}

const ARROW = 14;
const styles = StyleSheet.create({
  over: { ...StyleSheet.absoluteFillObject, zIndex: 50 },
  unplaced: { opacity: 0 },
  words: { position: 'absolute', borderRadius: Radii.lg, paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, paddingBottom: Spacing.md, gap: Spacing.sm, ...Shadows.md },
  arrow: { position: 'absolute', width: ARROW, height: ARROW, borderRadius: 3, transform: [{ rotate: '45deg' }] },
  arrowUnder: { bottom: -ARROW / 2 + 2 },
  arrowOver: { top: -ARROW / 2 + 2 },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md },
  text: { ...Typography.body, flex: 1 },
  foot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: Spacing.md },
  never: { minHeight: Sizes.hitTarget, justifyContent: 'center', flexShrink: 1 },
  neverText: { ...Typography.caption, textDecorationLine: 'underline' },
  got: { minHeight: 36, borderRadius: Radii.pill, paddingHorizontal: Spacing.lg, justifyContent: 'center' },
  gotText: { ...Typography.bodyStrong },
  pressed: { opacity: 0.8 },
  ring: { position: 'absolute', borderWidth: 2.5 },
});
