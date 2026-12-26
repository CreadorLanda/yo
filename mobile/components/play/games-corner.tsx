import { useEffect, useImperativeHandle, useRef, useState, type RefObject } from 'react';
import { Platform, Pressable, StyleSheet, View, type FocusEvent } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedReaction, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { goTo } from '@/components/play/bits';
import { PulledCloth, useCloth } from '@/components/play/cloth';
import { GamesList } from '@/components/play/games-list';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { PlayColors, Typography } from '@/constants/theme';
import { opened, smooth } from '@/data/cloth-shape';
import { CORNER_SIZE, cornerRest, type CornerForm, type Door } from '@/data/games-door';
import type { Fold } from '@/data/play-list';
import type { GameKind } from '@/data/play-theme';
import type { WebGame } from '@/data/web-games/model';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { t } from '@/i18n';

/** What is under the cloth goes back a little and loses its light, as the cloth comes over it. */
export const RECEDES = { size: 0.035, light: 0.5 };
/** The label hangs in the widest part of the corner, this far above its tip. */
const LABEL = { above: 60, w: 120 };

export type GamesCornerHandle = {
  open: () => void;
  swing: () => void;
  /** Put the list away on the way to another screen: nothing here takes the focus back. */
  leave: () => void;
};

type Props = {
  ref?: React.Ref<GamesCornerHandle>;
  door: Exclude<Door, null>;
  form: CornerForm;
  /** The middle of the icon in the header. Without a corner, the cloth comes down from there. */
  iconX?: number;
  /** What takes the focus back when there is no corner to give it to. */
  icon?: RefObject<View | null>;
  w: number;
  h: number;
  folds: Fold[];
  safeBottom: number;
  busy: GameKind | null;
  onPick: (id: GameKind) => void;
  /** The games with a page of their own, and the chat they are opened from. */
  web?: { games: readonly WebGame[]; chatId: string; door?: boolean };
  onOpenChange?: (open: boolean) => void;
  /** From the first touch until it is back at rest. */
  onShownChange?: (shown: boolean) => void;
  /** The keyboard is on the corner, or has left it. */
  onAimed?: (aimed: boolean) => void;
  /** How far the cloth has come over the thread, 0 to 1. */
  over?: SharedValue<number>;
  /** The games are somewhere else now, such as in the call: go there instead. */
  elsewhere?: () => void;
};

/** The corner of cloth that hangs from the header of a group, and the games on it once it is pulled. */
export function GamesCorner({ ref, door, form, iconX, icon, w, h, folds, safeBottom, busy, onPick, web, onOpenChange, onShownChange, onAimed, over, elsewhere }: Props) {
  const c = useTable();
  const still = useReduceMotion();
  const cloth = useCloth({
    w,
    h,
    rest: door === 'icon' ? cornerRest('tucked', w, iconX) : cornerRest(form, w),
    onOpen: () => onOpenChange?.(true),
    onClose: () => onOpenChange?.(false),
  });
  const { hem, progress, fade, open, shown, show, hide } = cloth;

  // Its pieces are many. They are drawn once the chat has settled, or at the first touch.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), 900);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => onShownChange?.(shown), [shown, onShownChange]);

  const corner = useRef<View>(null);
  const leaving = useRef(false);
  useImperativeHandle(ref, () => ({
    open: elsewhere ?? show,
    swing: cloth.swing,
    leave: () => {
      leaving.current = open;
      hide();
    },
  }));

  // Searching, or choosing messages, in the header above: the list makes way.
  const gone = door === 'corner' && form === 'gone';
  useEffect(() => {
    if (gone && open) hide();
    // `hide` is made again on every render, and does the same.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gone, open]);

  const wasOpen = useRef(false);
  useEffect(() => {
    const closed = wasOpen.current && !open;
    wasOpen.current = open;
    if (closed && !gone && !leaving.current) goTo((door === 'icon' ? icon : corner)?.current);
    if (closed) leaving.current = false;
  }, [open, gone, door, icon]);

  const whole = useSharedValue(form === 'full' ? 1 : 0);
  useEffect(() => {
    whole.value = withTiming(form === 'full' ? 1 : 0, { duration: 160 });
  }, [form, whole]);
  const label = useAnimatedStyle(() => ({
    opacity: whole.value * (1 - smooth(progress.value * 5)),
    transform: [{ translateX: hem.value.ax - LABEL.w / 2 }, { translateY: hem.value.ay - LABEL.above }],
  }));
  const veil = useAnimatedStyle(() => ({ opacity: progress.value * fade.value * RECEDES.light }));
  useAnimatedReaction(
    // With reduced motion nothing goes back: the cloth is there, or it is not.
    () => (hem.value.ay >= opened(w, h).ay - 2 && fade.value === 1 ? 1 : still ? 0 : Math.min(0.999, progress.value)),
    (now, before) => {
      if (over && now !== before) over.value = now;
    },
    [w, h, still],
  );

  const size = CORNER_SIZE[form === 'full' ? 'full' : 'small'];
  const handle = (
    <Pressable
      ref={corner}
      accessibilityRole="button"
      accessibilityLabel={t('play.open_games')}
      aria-expanded={open}
      onPress={elsewhere ?? (() => cloth.press(true))}
      onFocus={(e: FocusEvent) => onAimed?.(byKeyboard(e))}
      onBlur={() => onAimed?.(false)}
      style={styles.fill}
    />
  );
  return (
    <>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.veil, veil]} />
      <PulledCloth cloth={cloth} w={w} h={h}>
        {settled || shown ? (
          <GamesList folds={folds} w={w} h={h} place="chat" safeTop={0} safeBottom={safeBottom} busy={busy} onPick={onPick} web={web} cloth={cloth} />
        ) : null}
      </PulledCloth>
      {door === 'corner' ? (
        <Animated.View pointerEvents="none" style={[styles.label, label]} aria-hidden importantForAccessibility="no-hide-descendants">
          <Text style={[Typography.label, { color: c.mainInk }]} maxFontSizeMultiplier={1.15}>{t('play.games')}</Text>
        </Animated.View>
      ) : null}
      {door === 'icon' || open || gone ? null : (
        <View pointerEvents={form === 'tucked' ? 'none' : 'auto'} style={[styles.corner, { width: size.w, height: size.h }]}>
          {elsewhere ? (
            handle
          ) : (
            <GestureDetector gesture={cloth.corner}>
              <View style={styles.fill}>{handle}</View>
            </GestureDetector>
          )}
        </View>
      )}
    </>
  );
}

/** A browser also moves the focus to whatever is clicked, and says which of the two it was. */
function byKeyboard(e: FocusEvent): boolean {
  if (Platform.OS !== 'web') return true;
  return (e.target as unknown as HTMLElement).matches?.(':focus-visible') ?? false;
}

const styles = StyleSheet.create({
  veil: { backgroundColor: PlayColors.clothShade },
  label: { position: 'absolute', left: 0, top: 0, width: LABEL.w, alignItems: 'center' },
  corner: { position: 'absolute', right: 0, top: 0 },
  fill: { flex: 1 },
});
