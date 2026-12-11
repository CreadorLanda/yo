import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';

import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import { clampMusicStart, formatMusicClock, musicBars, type StoryMusicDraft } from '@/data/story-music';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

const STRIP_H = 64;
/** The window is this share of the strip, so there is track to see on both sides. */
const WINDOW_SHARE = 0.56;

/**
 * Which part of the song plays under the story.
 *
 * The window in the middle is as long as the story; the song's waveform
 * slides under it. Whatever sits in the window when the finger lifts is what
 * plays — the same gesture as every other app that does this, so nobody has
 * to learn it.
 */
export function StoryMusicEditor({
  music,
  trackMs,
  windowMs,
  positionMs,
  playing,
  onStart,
  onTogglePlay,
  onReplace,
  onRemove,
  onDone,
}: {
  music: StoryMusicDraft;
  /** 0 until the player has read the file. */
  trackMs: number;
  windowMs: number;
  /** Where the player is in the track. */
  positionMs: number;
  playing: boolean;
  onStart: (ms: number) => void;
  onTogglePlay: () => void;
  onReplace: () => void;
  onRemove: () => void;
  onDone: () => void;
}) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const scroller = useRef<ScrollView>(null);
  // While the finger is on the strip: what the window would play if it lifted now.
  const [dragStart, setDragStart] = useState<number | null>(null);

  const windowPx = Math.round(width * WINDOW_SHARE);
  const side = (width - windowPx) / 2;
  const pxPerMs = windowPx > 0 ? windowPx / windowMs : 0;
  const contentPx = Math.max(windowPx, Math.round(trackMs * pxPerMs));
  const scrollable = trackMs > windowMs;

  // One bar every 5 px at least, and never more than 900 of them, so a long
  // mix does not lay out thousands of views.
  const step = contentPx > 0 ? Math.max(5, contentPx / 900) : 5;
  const count = Math.max(0, Math.floor(contentPx / step));
  const bars = useMemo(() => musicBars(music.name, count), [music.name, count]);

  // Put the window where the start already is, once the strip and the track
  // both have a size: coming back to the editor shows the part chosen before.
  const placedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!pxPerMs || !trackMs) return;
    const key = `${music.uri}:${width}:${trackMs}`;
    if (placedFor.current === key) return;
    placedFor.current = key;
    scroller.current?.scrollTo({ x: music.startMs * pxPerMs, animated: false });
  }, [music.uri, music.startMs, pxPerMs, trackMs, width]);

  const startAt = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    clampMusicStart(e.nativeEvent.contentOffset.x / (pxPerMs || 1), windowMs, trackMs);
  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const ms = startAt(e);
    setDragStart(null);
    if (ms !== music.startMs) onStart(ms);
  };

  const start = dragStart ?? music.startMs;
  const progress =
    dragStart == null && playing ? Math.min(1, Math.max(0, (positionMs - music.startMs) / windowMs)) : 0;

  return (
    <Animated.View entering={FadeInDown.duration(220)} exiting={FadeOutDown.duration(160)} style={styles.card}>
      <View style={styles.head}>
        <View style={[styles.art, { backgroundColor: colors.primary }]}>
          <Ionicons name="musical-notes" size={20} color={CameraColors.onStage} />
        </View>
        <View style={styles.headText}>
          <Text style={styles.title} numberOfLines={1}>
            {music.title || t('stories.music_untitled')}
          </Text>
          <Text style={styles.sub} numberOfLines={1}>
            {trackMs > 0
              ? `${t('stories.music_from_device')} · ${formatMusicClock(trackMs)}`
              : t('stories.music_from_device')}
          </Text>
        </View>
        <Pressable
          onPress={onReplace}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('stories.music_replace')}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
        >
          <Ionicons name="swap-horizontal" size={18} color={CameraColors.onStage} />
        </Pressable>
        <Pressable
          onPress={onRemove}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('stories.music_remove')}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
        >
          <Ionicons name="trash-outline" size={18} color={CameraColors.onStage} />
        </Pressable>
      </View>

      <View style={styles.strip} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 ? (
          <>
            <ScrollView
              ref={scroller}
              horizontal
              scrollEnabled={scrollable}
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="always"
              contentContainerStyle={{ paddingHorizontal: side }}
              scrollEventThrottle={16}
              onScroll={(e) => setDragStart(startAt(e))}
              onScrollEndDrag={(e) => {
                // Without a fling there is no momentum end to wait for.
                const v = e.nativeEvent.velocity?.x ?? 0;
                if (Math.abs(v) < 0.05) settle(e);
              }}
              onMomentumScrollEnd={settle}
            >
              <View style={[styles.bars, { width: contentPx }]}>
                {bars.map((h, i) => (
                  <View
                    key={i}
                    style={[
                      styles.bar,
                      { width: step * 0.55, marginRight: step * 0.45, height: 10 + h * (STRIP_H - 22) },
                    ]}
                  />
                ))}
              </View>
            </ScrollView>
            {/* The part that plays. */}
            <View pointerEvents="none" style={[styles.window, { left: side, width: windowPx }]}>
              <View
                style={[styles.windowFill, { width: `${progress * 100}%`, backgroundColor: `${colors.primary}66` }]}
              />
            </View>
          </>
        ) : null}
      </View>

      <View style={styles.foot}>
        <Pressable
          onPress={onTogglePlay}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={playing ? t('stories.music_pause') : t('stories.music_play')}
          style={({ pressed }) => [styles.playBtn, pressed && styles.pressed]}
        >
          <Ionicons name={playing ? 'pause' : 'play'} size={16} color={CameraColors.stage} />
        </Pressable>
        <View style={styles.footText}>
          <Text style={styles.clock}>
            {formatMusicClock(start)} – {formatMusicClock(start + Math.min(windowMs, trackMs || windowMs))}
          </Text>
          <Text style={styles.hint} numberOfLines={1}>
            {scrollable ? t('stories.music_drag_hint') : t('stories.music_short_hint')}
          </Text>
        </View>
        <Pressable
          onPress={onDone}
          accessibilityRole="button"
          style={({ pressed }) => [styles.doneBtn, { backgroundColor: colors.primary }, pressed && styles.pressed]}
        >
          <Text style={styles.doneLabel}>{t('common.done')}</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
    padding: Spacing.md,
    gap: Spacing.md,
    borderRadius: Radii.xl,
    backgroundColor: 'rgba(10,11,15,0.86)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: CameraColors.hairline,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  art: {
    width: 40,
    height: 40,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headText: { flex: 1, minWidth: 0 },
  title: { ...Typography.bodyStrong, color: CameraColors.onStage },
  sub: { ...Typography.micro, color: CameraColors.onStageMuted, marginTop: 1 },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: CameraColors.controlActive,
  },
  pressed: { opacity: 0.7 },
  strip: { height: STRIP_H, justifyContent: 'center' },
  bars: { height: STRIP_H, flexDirection: 'row', alignItems: 'center' },
  bar: { borderRadius: 2, backgroundColor: CameraColors.onStageFaint },
  window: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: Radii.md,
    borderWidth: 2,
    borderColor: CameraColors.onStage,
    backgroundColor: 'rgba(255,255,255,0.10)',
    overflow: 'hidden',
  },
  windowFill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  playBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: CameraColors.onStage,
  },
  footText: { flex: 1, minWidth: 0 },
  clock: { ...Typography.label, color: CameraColors.onStage, fontVariant: ['tabular-nums'] },
  hint: { ...Typography.micro, color: CameraColors.onStageMuted },
  doneBtn: {
    paddingHorizontal: Spacing.lg,
    height: 36,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneLabel: { ...Typography.label, color: CameraColors.onStage },
});
