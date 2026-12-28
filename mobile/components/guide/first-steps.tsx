import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { useEffect, type ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { useCurrentUser } from '@/data/auth-store';
import { stepsDue, type Step } from '@/data/guide-model';
import { closeSteps, loadGuide, stepTaken, useGuide } from '@/data/guide-store';
import { backupOnThisPhone } from '@/data/key-backup-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

const LOOKS: Record<Step, { icon: ComponentProps<typeof Ionicons>['name']; to: Href }> = {
  photo: { icon: 'person-circle-outline', to: '/profile' },
  friend: { icon: 'person-add-outline', to: '/search' },
  message: { icon: 'chatbubble-outline', to: '/search' },
  backup: { icon: 'key-outline', to: '/key-backup' },
  play: { icon: 'game-controller-outline', to: '/play' },
};

/** Whether the first steps are on the screen, for what would say the same beside them. */
export function useStepsShown(): boolean {
  const user = useCurrentUser();
  const kept = useGuide();
  return !!kept && !!stepsDue(kept, user?.created_at, Date.now());
}

/**
 * The first things worth doing, for a new account (#816). Each leads to where it
 * is done, and is ticked by itself once it is. It goes when all of them are, when
 * it is closed, or when the account is no longer new.
 *
 * `wrote`: a chat where they wrote last. `friend`: one with a person in it.
 */
export function FirstSteps({ focused, friend, wrote }: { focused: boolean; friend?: string; wrote: boolean }) {
  const { colors, card } = useTheme();
  const user = useCurrentUser();
  const kept = useGuide();
  const steps = kept && stepsDue(kept, user?.created_at, Date.now());
  const waits = !!steps;
  const photo = !!user?.avatar_uri;
  useEffect(() => void loadGuide(), [user?.id]);
  useEffect(() => {
    if (!waits) return;
    if (photo) stepTaken('photo');
    if (friend) stepTaken('friend');
    if (wrote) stepTaken('message');
  }, [waits, photo, friend, wrote]);
  useEffect(() => {
    if (waits && focused) void backupOnThisPhone().then((on) => on && stepTaken('backup'));
  }, [waits, focused]);
  if (!steps) return null;

  const done = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done)?.step;
  return (
    <View style={[styles.card, { backgroundColor: card, borderColor: colors.border }]}>
      <View style={styles.head}>
        <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
          {t('guide.steps_title')}
        </Text>
        <Text style={[styles.count, { color: colors.textSecondary }]}>{t('guide.steps_count', { n: done, total: steps.length })}</Text>
        <Pressable onPress={closeSteps} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('guide.steps_close')}>
          <Ionicons name="close" size={20} color={colors.textMuted} />
        </Pressable>
      </View>
      <View style={[styles.track, { backgroundColor: colors.divider }]}>
        <View style={[styles.fill, { backgroundColor: colors.primary, width: `${(done / steps.length) * 100}%` }]} />
      </View>
      {steps.map(({ step, done: ok }) => (
        <Pressable
          key={step}
          disabled={ok}
          onPress={() => router.push(step === 'message' && friend ? `/chat/${friend}` : LOOKS[step].to)}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityState={{ checked: ok, disabled: ok }}
          accessibilityLabel={ok ? `${t(`guide.step.${step}`)}, ${t('guide.step_done')}` : t(`guide.step.${step}`)}
        >
          <Ionicons name={ok ? 'checkmark-circle' : LOOKS[step].icon} size={22} color={ok ? colors.success : step === next ? colors.primary : colors.textSecondary} />
          <Text style={[step === next ? styles.next : styles.label, { color: ok ? colors.textSecondary : colors.text }]}>{t(`guide.step.${step}`)}</Text>
          {ok ? null : <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: Spacing.lg, marginVertical: Spacing.sm, borderRadius: Radii.lg, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, paddingBottom: Spacing.xs },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  title: { ...Typography.bodyStrong, flex: 1 },
  count: { ...Typography.caption },
  track: { height: 4, borderRadius: 2, marginTop: Spacing.sm, marginBottom: Spacing.xs, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2 },
  row: { minHeight: Sizes.hitTarget, paddingVertical: Spacing.xs, flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  label: { ...Typography.body, flex: 1 },
  next: { ...Typography.bodyStrong, flex: 1 },
  pressed: { opacity: 0.6 },
});
