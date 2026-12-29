import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, BackHandler, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThreadNote } from '@/components/gallery/thread-note';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { WebGameFrame } from '@/components/web-games/frame';
import type { FrameHandle } from '@/components/web-games/frame-props';
import { Radii, Sizes, Spacing } from '@/constants/theme';
import { madeLook, myLook, setMyFace, setMyLook } from '@/data/character/store';
import { isLook } from '@/data/character/look';
import { appAlert } from '@/data/dialog-store';
import { gameBridge, type Hello } from '@/data/web-games/bridge';
import { loadWebGames, useHousePage } from '@/data/web-games/store';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useStableCallback } from '@/hooks/use-stable-callback';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, t } from '@/i18n';

const LOOK_EVERY = 1000;
/** The page is asked for at once. A phone that knows of none, and has no network to ask, is told after this. */
const FOUND_WITHIN = 6000;

/** A slow phone draws all the clothes at once, and says nothing meanwhile. Ours comes back, and the way out is the app's. */
const SILENT = 20_000;

/** A mirror that opens at once shows no sign of being on its way. */
const PATIENCE = 350;

const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

/**
 * The mirror (games/espelho): a page of the house in a closed frame, like a game, that shows a person their character and
 * lets them make it. It says the look and a picture of the face back, and only when the person says that it is right. Closed
 * without that, everything is as it was, and somebody who changed something is asked first. It also says how far back they
 * can go: the way back of the phone undoes, one thing at a time, and closes when there is nothing left to undo.
 */
export default function CharacterScreen() {
  const c = useTable();
  const { colors, isDark } = useTheme();
  const page = useHousePage('espelho');
  const safe = useSafeAreaInsets();
  const calm = useReduceMotion();
  const letters = useWindowDimensions().fontScale;
  const frame = useRef<FrameHandle>(null);
  const [round, setRound] = useState(0);
  const [painted, setPainted] = useState(false);
  const [broke, setBroke] = useState(false);
  const face = useRef<string | undefined>(undefined);
  const [from] = useState(() => ({ look: myLook(), fresh: !madeLook() }));
  /** How many things can be undone, and whether they are another one than when they came. */
  const made = useRef({ steps: 0, changed: false });
  /** Why it is not there, for whoever reads the log: the person is told only what they can do. */
  const fail = useStableCallback((why: string) => {
    if (broke) return;
    console.warn('[character] the mirror did not open:', why);
    setBroke(true);
  });
  const close = useStableCallback(() => {
    if (!made.current.changed || broke) return leave();
    appAlert(t('character.lose_title'), t('character.lose_body'), [
      { text: t('character.lose_stay'), style: 'cancel' },
      { text: t('character.lose_go'), style: 'destructive', onPress: leave },
    ]);
  });
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (made.current.steps && !broke) frame.current?.say({ say: 'back' });
      else close();
      return true;
    });
    return () => sub.remove();
  }, [broke, close]);

  const [line] = useState(() =>
    gameBridge((m) => {
      if (m.type === 'painted') {
        setPainted(true);
        setBroke(false);
      } else if (m.type === 'haptic') void (m.kind === 'win' ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)).catch(() => {});
      else if (m.type === 'store') {
        // The face is said first, and goes with the look that it is of.
        if (m.key === 'face' && typeof m.value === 'string') face.current = m.value;
        if (m.key === 'look' && isLook(m.value)) {
          setMyLook(m.value, face.current);
          if (face.current) setMyFace(m.value, face.current);
        }
        if (m.key === 'made') {
          const { steps, changed } = (m.value ?? {}) as { steps?: unknown; changed?: unknown };
          made.current = { steps: Number(steps) || 0, changed: changed === true };
        }
      } else if (m.type === 'exit') leave();
    }, Date.now, { silent: SILENT }),
  );
  const again = useStableCallback(() => {
    line.open();
    setPainted(false);
    setBroke(false);
    made.current = { steps: 0, changed: false };
    setRound((n) => n + 1);
    void loadWebGames({ now: true });
  });
  useEffect(() => {
    line.open();
  }, [line, page?.page]);
  useEffect(() => {
    if (!page) {
      const late = setTimeout(() => fail('no page'), FOUND_WITHIN);
      return () => clearTimeout(late);
    }
    const look = setInterval(() => {
      const why = line.trouble();
      if (why) fail(why);
    }, LOOK_EVERY);
    return () => clearInterval(look);
  }, [line, page, fail]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      const away = state !== 'active';
      line.pause(away);
      frame.current?.say({ say: away ? 'pause' : 'resume' });
    });
    return () => sub.remove();
  }, [line]);

  const { top, right, bottom, left } = safe;
  const look = useMemo<Pick<Hello, 'theme' | 'insets' | 'letters'>>(() => ({ theme: { dark: isDark, main: colors.primary }, insets: [top, right, bottom, left], letters }), [isDark, colors.primary, top, right, bottom, left, letters]);
  const told = useRef(look);
  useEffect(() => {
    if (told.current === look) return;
    told.current = look;
    frame.current?.say({ say: 'theme', hello: look });
  }, [look]);

  return (
    <View style={[styles.screen, { backgroundColor: c.ground }]}>
      {page && !broke ? (
        <View style={StyleSheet.absoluteFill} role="region" aria-label={t('character.title')}>
          <WebGameFrame
            key={round}
            ref={frame}
            game={page}
            hello={() => ({ ...look, name: '', lang: getLocale(), calm, caps: [], share: false, store: {}, start: { data: from } })}
            onSaid={line.hear}
            onGone={fail}
          />
        </View>
      ) : null}
      {painted || broke ? null : <Animated.View pointerEvents="none" exiting={FadeOut.duration(220)} style={[StyleSheet.absoluteFill, { backgroundColor: c.ground }]}><Opens calm={calm} color={colors.primary} /></Animated.View>}
      {broke ? (
        <View style={styles.broke}>
          <ThreadNote how="broken" title={t('character.away_title')} body={t('character.away_body')}>
            <TableButton tone="main" label={t('character.again')} onPress={again} />
          </ThreadNote>
        </View>
      ) : null}
      <Pressable onPress={close} hitSlop={6} style={({ pressed }) => [styles.close, { top: safe.top + Spacing.sm, left: safe.left + Spacing.md, backgroundColor: c.tile }, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={t('character.close')}>
        <Ionicons name="close" size={24} color={c.text} />
      </Pressable>
    </View>
  );
}

/** Where they will stand, while they are on their way: the round stage, in the colour that it will have, and its shadow. */
function Opens({ calm, color }: { calm: boolean; color: string }) {
  const { width, height } = useWindowDimensions();
  const beat = useSharedValue(0.35);
  useEffect(() => {
    if (!calm) beat.value = withRepeat(withTiming(0.8, { duration: 900 }), -1, true);
  }, [calm, beat]);
  const light = useAnimatedStyle(() => ({ opacity: calm ? 0.6 : beat.value }));
  // The mirror has the upper part of the screen, and in a wide one the left.
  const wide = width > height;
  const w = Math.min(190, (wide ? width * 0.46 : width) * 0.46);
  return (
    <Animated.View entering={FadeIn.delay(PATIENCE).duration(220)} style={[styles.opens, wide ? { width: '46%', height: '100%' } : { width: '100%', height: '45%' }]} accessibilityRole="progressbar" accessibilityLabel={t('character.opens')}>
      <Animated.View style={light}><View style={{ width: w, height: w, borderRadius: w / 2, backgroundColor: color, transform: [{ scaleY: 0.36 }], marginBottom: -w * 0.32 }} /></Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  opens: { alignItems: 'center', justifyContent: 'flex-end', paddingBottom: '9%' },
  screen: { flex: 1 },
  broke: { flex: 1, justifyContent: 'center' },
  close: { position: 'absolute', width: Sizes.hitTarget, height: Sizes.hitTarget, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});
