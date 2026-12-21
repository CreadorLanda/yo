import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * A nudge in the thread (#126).
 *
 * Not a bubble: a nudge has nothing to read, reply to or react to, so it sits
 * in the middle like the line MSN wrote ("Ana just sent you a nudge"). It is
 * a notch louder than a system notice — the icon carries the primary colour,
 * and a nudge that has just arrived rattles once, so the row explains the
 * shake that came with it.
 */
export function NudgeRow({
  mine,
  name,
  timestamp,
  fresh = false,
}: {
  mine: boolean;
  /** The other person when it is mine; whoever sent it when it is not. */
  name: string;
  timestamp?: string;
  /** Just arrived: rattle once. */
  fresh?: boolean;
}) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const tilt = useSharedValue(0);

  useEffect(() => {
    if (!fresh || reduceMotion) return;
    tilt.value = withSequence(
      withTiming(-12, { duration: 60 }),
      withTiming(12, { duration: 80 }),
      withTiming(-8, { duration: 80 }),
      withTiming(8, { duration: 80 }),
      withTiming(0, { duration: 70 }),
    );
  }, [fresh, reduceMotion, tilt]);

  const iconStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${tilt.value}deg` }] }));
  const who = name || t('chat.nudge_someone');
  const label = mine ? t('chat.nudge_sent', { name: who }) : t('chat.nudge_received', { name: who });

  return (
    <View style={styles.row} accessible accessibilityLabel={timestamp ? `${label}, ${timestamp}` : label}>
      <View style={[styles.pill, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Animated.View style={[styles.badge, { backgroundColor: colors.surfaceMuted }, iconStyle]}>
          <Ionicons name="pulse" size={13} color={colors.primary} />
        </Animated.View>
        <Text style={[styles.text, { color: colors.text }]} numberOfLines={2}>
          {label}
        </Text>
        {timestamp ? (
          <Text style={[styles.time, { color: colors.textMuted }]}>{timestamp}</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    marginVertical: Spacing.sm,
    paddingHorizontal: Spacing.xl,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingLeft: Spacing.xs,
    paddingRight: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: '100%',
  },
  badge: {
    width: 24,
    height: 24,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    ...Typography.label,
    flexShrink: 1,
  },
  time: {
    ...Typography.micro,
  },
});
