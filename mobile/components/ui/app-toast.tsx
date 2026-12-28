import Ionicons from '@expo/vector-icons/Ionicons';
import { useSegments } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SheetGlass } from '@/components/ui/sheet-glass';
import { Text } from '@/components/ui/text';
import { Radii, Shadows, Sizes, Spacing, Typography } from '@/constants/theme';
import { retryStoryPublish, useStories } from '@/data/story-store';
import { withAlpha } from '@/data/theme-model';
import { hideToast, useToast } from '@/data/toast-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** The round button every tab but Activity has in this corner. */
const FAB = 56;
/** Room for a message composer, which most other screens end in. */
const COMPOSER = 56;

/**
 * Global status strip — mounts once at the root so background story
 * publishes (and other jobs) can report progress after the composer closes.
 *
 * A pane of the same material as the dialogs. Only the icon carries the tone:
 * a whole bar of green or red shouted louder than what it had to say.
 */
export function AppToast() {
  const toast = useToast();
  const stories = useStories();
  const { colors, layout } = useTheme();
  const insets = useSafeAreaInsets();
  const onTabs = (useSegments() as string[])[0] === '(tabs)';

  if (!toast) return null;

  // Only on the toast that says that this one failed: under any other error, one
  // press would publish something from days ago.
  const failed = toast.failedStory ? stories.find((s) => s.id === toast.failedStory && s.uploadStatus === 'failed') : undefined;
  const canRetry = !!failed;
  // Zero means it stays until the job behind it ends: something is running.
  const running = toast.tone === 'info' && toast.durationMs === 0;
  const below = onTabs ? (layout.tabBarPosition === 'bottom' ? Sizes.tabBar + Spacing.lg : Spacing.sm) : COMPOSER;

  return (
    <Animated.View
      entering={FadeInDown.duration(220)}
      exiting={FadeOutDown.duration(160)}
      pointerEvents="box-none"
      style={[
        styles.wrap,
        { bottom: Math.max(insets.bottom, Spacing.md) + below, right: Spacing.lg + (onTabs ? FAB + Spacing.md : 0) },
      ]}
    >
      <View style={[styles.lift, { backgroundColor: withAlpha(colors.surface, 0.5) }]}>
        <Pressable
          onPress={() => hideToast(toast.id)}
          style={[styles.card, { borderColor: colors.border }]}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          accessibilityLabel={toast.message}
          accessibilityHint={t('common.close')}
        >
          <SheetGlass color={colors.surface} />
          {running ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : toast.tone === 'success' ? (
            <Ionicons name="checkmark-circle" size={22} color={colors.success} />
          ) : toast.tone === 'error' ? (
            <Ionicons name="alert-circle" size={22} color={colors.danger} />
          ) : (
            <Ionicons name="information-circle" size={22} color={colors.primary} />
          )}
          <Text style={[styles.text, { color: colors.text }]} numberOfLines={3}>
            {toast.message}
          </Text>
          {canRetry ? (
            <Pressable
              onPress={() => {
                if (failed) retryStoryPublish(failed.id);
              }}
              hitSlop={8}
              style={({ pressed }) => [styles.action, { backgroundColor: colors.primary }, pressed && styles.pressed]}
              accessibilityRole="button"
            >
              <Text style={[styles.actionText, { color: colors.onPrimary }]}>{t('stories.retry')}</Text>
            </Pressable>
          ) : null}
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: Spacing.lg,
    alignItems: 'flex-start',
    zIndex: 9999,
    elevation: 20,
  },
  // The shadow sits outside the pane, which has to clip its glass.
  lift: { ...Shadows.md, elevation: 0, borderRadius: Radii.xl, maxWidth: 440 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: Sizes.control,
    paddingLeft: Spacing.md,
    paddingRight: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: Radii.xl,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  text: { ...Typography.callout, fontWeight: '600', flexShrink: 1 },
  action: { minHeight: 32, justifyContent: 'center', paddingHorizontal: Spacing.md, borderRadius: Radii.pill },
  actionText: { ...Typography.label },
  pressed: { opacity: 0.8 },
});
