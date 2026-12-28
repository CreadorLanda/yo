import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { formatClock, REEL_SECONDS } from '@/data/camera-modes';
import { playedMs, REEL_SPEEDS, reelMs, type ReelPart, type ReelSpeed } from '@/data/reel-parts';
import { getLocale, t } from '@/i18n';

/** `0,5x` or `0.5x`, as each language writes it. */
export const speedName = (speed: ReelSpeed): string => `${speed.toLocaleString(getLocale())}x`;

/** How fast the next part is going to play. */
export function SpeedChips({ value, onChange }: { value: ReelSpeed; onChange: (speed: ReelSpeed) => void }) {
  return (
    <View style={styles.speeds} accessibilityRole="radiogroup" accessibilityLabel={t('camera.speed')}>
      {REEL_SPEEDS.map((speed) => {
        const on = speed === value;
        return (
          <Pressable
            key={speed}
            onPress={() => {
              if (on) return;
              Haptics.selectionAsync();
              onChange(speed);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={[styles.speed, on && styles.speedOn]}
          >
            <Text style={[styles.speedText, on && styles.speedTextOn]}>{speedName(speed)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The minute of a reel along the top: a piece for each part, with a cut between them, and the one that is being filmed as it grows. */
export function PartsBar({ parts, filmSeconds, dropping, top }: { parts: readonly ReelPart[]; filmSeconds: number | null; dropping: boolean; top: number }) {
  const whole = REEL_SECONDS * 1000;
  return (
    <View style={[styles.bar, { top }]} pointerEvents="none">
      {parts.map((part, i) => (
        <View
          key={part.uri}
          style={[styles.piece, { width: `${(playedMs(part) / whole) * 100}%` }, dropping && i === parts.length - 1 && styles.pieceGoing]}
        />
      ))}
      {filmSeconds === null ? null : <Growing seconds={filmSeconds} />}
    </View>
  );
}

/** It fills what is left in the time that there is to film. */
function Growing({ seconds }: { seconds: number }) {
  const at = useSharedValue(0);
  useEffect(() => {
    at.value = withTiming(1, { duration: seconds * 1000, easing: Easing.linear, reduceMotion: ReduceMotion.Never });
  }, [at, seconds]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleX: at.value }] }));
  return <Animated.View style={[styles.growing, style]} />;
}

/** How long that last tap goes on asking for another. */
const DROP_MS = 3000;

/** Under the picture, once something is filmed: take the last part back, or go on. */
export function PartsRow({
  parts,
  dropping,
  onDropping,
  onDrop,
  onNext,
}: {
  parts: readonly ReelPart[];
  dropping: boolean;
  onDropping: (on: boolean) => void;
  onDrop: () => void;
  onNext: () => void;
}) {
  useEffect(() => {
    if (!dropping) return;
    const timer = setTimeout(() => onDropping(false), DROP_MS);
    return () => clearTimeout(timer);
  }, [dropping, onDropping]);
  return (
    <View style={styles.row}>
      {/* What was filmed does not come back, so one tap shows which it is and another takes it away. */}
      <Pressable
        onPress={() => {
          Haptics.impactAsync(dropping ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
          if (dropping) onDrop();
          onDropping(!dropping);
        }}
        style={[styles.back, dropping && styles.backGoing]}
        accessibilityRole="button"
        accessibilityLabel={t(dropping ? 'camera.drop_part_sure' : 'camera.drop_part')}
      >
        <Ionicons name="backspace-outline" size={20} color={CameraColors.onStage} />
        {dropping ? <Text style={styles.backText}>{t('camera.leave_parts')}?</Text> : null}
      </Pressable>
      <Pressable onPress={onNext} style={({ pressed }) => [styles.next, pressed && styles.pressed]} accessibilityRole="button">
        <Text style={styles.nextText}>
          {t('camera.next')} {formatClock(reelMs(parts) / 1000)}
        </Text>
        <Ionicons name="chevron-forward" size={16} color={CameraColors.stage} />
      </Pressable>
    </View>
  );
}

/** How long the reel is, while a part of it is filmed. */
export function useReelClock(fromMs: number, speed: number): number {
  const [seconds, setSeconds] = useState(fromMs / 1000);
  useEffect(() => {
    const began = Date.now();
    const timer = setInterval(() => setSeconds((fromMs + (Date.now() - began) / speed) / 1000), 250);
    return () => clearInterval(timer);
  }, [fromMs, speed]);
  return seconds;
}

const styles = StyleSheet.create({
  speeds: {
    flexDirection: 'row',
    alignSelf: 'center',
    borderRadius: Radii.pill,
    backgroundColor: CameraColors.scrim,
    borderWidth: 1,
    borderColor: CameraColors.hairline,
    padding: 3,
  },
  speed: { minWidth: 56, height: Sizes.hitTarget - 6, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.sm },
  speedOn: { backgroundColor: CameraColors.onStage },
  speedText: { ...Typography.label, color: CameraColors.onStage, fontVariant: ['tabular-nums'] },
  speedTextOn: { color: CameraColors.stage },

  bar: { position: 'absolute', left: Spacing.lg, right: Spacing.lg, height: 4, borderRadius: 2, overflow: 'hidden', flexDirection: 'row', backgroundColor: CameraColors.controlActive },
  piece: { height: '100%', backgroundColor: CameraColors.recording, borderRightWidth: 2, borderRightColor: CameraColors.onStage },
  pieceGoing: { backgroundColor: CameraColors.onStage },
  growing: { flex: 1, height: '100%', backgroundColor: CameraColors.recording, transformOrigin: 'left' },

  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm, paddingHorizontal: Spacing.lg },
  back: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minWidth: Sizes.hitTarget,
    height: Sizes.hitTarget,
    justifyContent: 'center',
    borderRadius: Radii.pill,
    backgroundColor: CameraColors.scrim,
    paddingHorizontal: Spacing.md,
  },
  backGoing: { backgroundColor: CameraColors.recording },
  backText: { ...Typography.label, color: CameraColors.onStage, flexShrink: 1 },
  next: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    height: Sizes.hitTarget,
    paddingLeft: Spacing.lg,
    paddingRight: Spacing.md,
    borderRadius: Radii.pill,
    backgroundColor: CameraColors.onStage,
  },
  pressed: { opacity: 0.85 },
  nextText: { ...Typography.label, color: CameraColors.stage, fontVariant: ['tabular-nums'] },
});
