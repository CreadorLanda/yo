import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThreadNote } from '@/components/gallery/thread-note';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { WebGameFrame } from '@/components/web-games/frame';
import type { FrameHandle } from '@/components/web-games/frame-props';
import { Radii, Sizes, Spacing } from '@/constants/theme';
import { myLook, setMyFace, setMyLook } from '@/data/character/store';
import { isLook } from '@/data/character/look';
import { gameBridge, type Hello } from '@/data/web-games/bridge';
import { loadWebGames, useHousePage } from '@/data/web-games/store';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useStableCallback } from '@/hooks/use-stable-callback';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, t } from '@/i18n';

const LOOK_EVERY = 1000;
/** The page is asked for at once. A phone that knows of none, and has no network to ask, is told after this. */
const FOUND_WITHIN = 6000;

const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

/**
 * The mirror (games/espelho): a page of the house in a closed frame, like a game, that shows a person their character and
 * lets them make it. It says two things back, the look and a picture of the face, and only when the person says that it is
 * right. Closed without that, everything is as it was.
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
  const [from] = useState(myLook);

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
      } else if (m.type === 'exit') back();
    }),
  );
  const again = useStableCallback(() => {
    line.open();
    setPainted(false);
    setBroke(false);
    setRound((n) => n + 1);
    void loadWebGames({ now: true });
  });
  useEffect(() => {
    line.open();
  }, [line, page?.page]);
  useEffect(() => {
    if (!page) {
      const late = setTimeout(() => setBroke(true), FOUND_WITHIN);
      return () => clearTimeout(late);
    }
    const look = setInterval(() => line.trouble() && setBroke(true), LOOK_EVERY);
    return () => clearInterval(look);
  }, [line, page]);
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
            hello={() => ({ ...look, name: '', lang: getLocale(), calm, caps: [], share: false, store: {}, start: { data: { look: from } } })}
            onSaid={line.hear}
            onGone={() => setBroke(true)}
          />
        </View>
      ) : null}
      {painted || broke ? null : <Animated.View pointerEvents="none" exiting={FadeOut.duration(220)} style={[StyleSheet.absoluteFill, { backgroundColor: c.ground }]} />}
      {broke ? (
        <View style={styles.broke}>
          <ThreadNote how="broken" title={t('character.away_title')} body={t('character.away_body')}>
            <TableButton tone="main" label={t('character.again')} onPress={again} />
          </ThreadNote>
        </View>
      ) : null}
      <Pressable onPress={back} hitSlop={6} style={({ pressed }) => [styles.close, { top: safe.top + Spacing.sm, left: safe.left + Spacing.md, backgroundColor: c.tile }, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={t('character.close')}>
        <Ionicons name="close" size={24} color={c.text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  broke: { flex: 1, justifyContent: 'center' },
  close: { position: 'absolute', width: Sizes.hitTarget, height: Sizes.hitTarget, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});
