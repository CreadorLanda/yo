import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import {
  MAX_TRIM_MS,
  MIN_TRIM_MS,
  clockLabel,
  initialRange,
  moveEnd,
  moveStart,
  needsTrim,
  type TrimRange,
} from '@/data/story-trim';
import { t } from '@/i18n';

const HANDLE = 22;

/**
 * Pick the stretch of a video that becomes the story (#535).
 *
 * Two handles on a bar the length of the clip, never closer than a second
 * and never further apart than a story lasts. The bar shows where the chosen
 * stretch sits; the clip behind keeps playing, so what is picked can be
 * watched against it.
 */
export function StoryTrim({
  durationMs,
  initial,
  busy,
  onCancel,
  onApply,
  maxMs = MAX_TRIM_MS,
  title,
  hint,
}: {
  durationMs: number;
  /** Longest stretch that can be chosen; a story by default, less for a wink (#680). */
  maxMs?: number;
  /** Words for another use than a story. */
  title?: string;
  hint?: string;
  /** The stretch already chosen, when reopening. */
  initial?: TrimRange | null;
  busy: boolean;
  onCancel: () => void;
  onApply: (range: TrimRange) => void;
}) {
  const insets = useSafeAreaInsets();
  const [range, setRange] = useState<TrimRange>(initial ?? initialRange(durationMs, maxMs));
  const rangeRef = useRef(range);
  rangeRef.current = range;
  const [width, setWidth] = useState(0);
  const widthRef = useRef(0);
  widthRef.current = width;
  const grab = useRef(0);

  const toMs = (x: number) => (widthRef.current > 0 ? (x / widthRef.current) * durationMs : 0);
  const commit = (next: TrimRange) => {
    rangeRef.current = next;
    setRange(next);
  };

  const pan = useMemo(
    () => ({
      start: PanResponder.create({
        onStartShouldSetPanResponder: () => !busy,
        onPanResponderGrant: () => {
          grab.current = rangeRef.current.startMs;
        },
        onPanResponderMove: (_, g) => commit(moveStart(rangeRef.current, grab.current + toMs(g.dx), durationMs, maxMs)),
      }),
      end: PanResponder.create({
        onStartShouldSetPanResponder: () => !busy,
        onPanResponderGrant: () => {
          grab.current = rangeRef.current.endMs;
        },
        onPanResponderMove: (_, g) => commit(moveEnd(rangeRef.current, grab.current + toMs(g.dx), durationMs, maxMs)),
      }),
    }),
    // The handlers read refs, so they stay the same for the whole clip.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [durationMs, busy, maxMs],
  );

  const left = width > 0 ? (range.startMs / durationMs) * width : 0;
  const right = width > 0 ? (range.endMs / durationMs) * width : 0;
  const length = range.endMs - range.startMs;

  return (
    <Animated.View
      entering={FadeIn.duration(160)}
      style={[styles.panel, { paddingBottom: insets.bottom + Spacing.lg }]}
    >
      <Text style={styles.title}>{title ?? t('stories.trim')}</Text>
      <Text style={styles.hint}>
        {hint ?? (needsTrim(durationMs)
          ? t('stories.trim_hint_long', { minutes: MAX_TRIM_MS / 60_000 })
          : t('stories.trim_hint', { seconds: MIN_TRIM_MS / 1000 }))}
      </Text>

      <View style={styles.barWrap} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <View style={styles.track} />
        <View style={[styles.chosen, { left, width: Math.max(0, right - left) }]} />
        <View
          {...pan.start.panHandlers}
          hitSlop={14}
          accessibilityRole="adjustable"
          accessibilityLabel={t('stories.trim_start')}
          style={[styles.handle, { left: left - HANDLE / 2 }]}
        />
        <View
          {...pan.end.panHandlers}
          hitSlop={14}
          accessibilityRole="adjustable"
          accessibilityLabel={t('stories.trim_end')}
          style={[styles.handle, { left: right - HANDLE / 2 }]}
        />
      </View>

      <View style={styles.times}>
        <Text style={styles.time}>{clockLabel(range.startMs)}</Text>
        <Text style={styles.length}>{t('stories.trim_length', { seconds: (length / 1000).toFixed(1) })}</Text>
        <Text style={styles.time}>{clockLabel(range.endMs)}</Text>
      </View>

      <View style={styles.actions}>
        <Pressable onPress={onCancel} disabled={busy} style={styles.button} accessibilityRole="button">
          <Text style={styles.buttonText}>{t('common.cancel')}</Text>
        </Pressable>
        <Pressable
          onPress={() => onApply(range)}
          disabled={busy}
          style={[styles.button, styles.primary]}
          accessibilityRole="button"
        >
          {busy ? (
            <ActivityIndicator color={CameraColors.onStage} />
          ) : (
            <Text style={styles.buttonText}>{t('stories.trim_apply')}</Text>
          )}
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    gap: Spacing.sm,
    backgroundColor: CameraColors.stage,
    borderTopLeftRadius: Radii.lg,
    borderTopRightRadius: Radii.lg,
  },
  title: { ...Typography.h3, color: CameraColors.onStage, textAlign: 'center' },
  hint: { ...Typography.caption, color: CameraColors.onStageMuted, textAlign: 'center' },
  barWrap: { height: 44, justifyContent: 'center', marginVertical: Spacing.md, marginHorizontal: HANDLE / 2 },
  track: { height: 6, borderRadius: Radii.pill, backgroundColor: CameraColors.control },
  chosen: { position: 'absolute', height: 6, borderRadius: Radii.pill, backgroundColor: CameraColors.controlActive },
  handle: {
    position: 'absolute',
    width: HANDLE,
    height: 34,
    borderRadius: Radii.sm,
    backgroundColor: CameraColors.onStage,
  },
  times: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  time: { ...Typography.caption, color: CameraColors.onStageMuted },
  length: { ...Typography.label, color: CameraColors.onStage },
  actions: { flexDirection: 'row', gap: Spacing.md, marginTop: Spacing.sm },
  button: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    borderRadius: Radii.pill,
    backgroundColor: CameraColors.control,
  },
  primary: { backgroundColor: CameraColors.controlActive },
  buttonText: { ...Typography.label, color: CameraColors.onStage },
});
