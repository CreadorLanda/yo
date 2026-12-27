import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * Shown on a direct chat when the peer's published identity no longer
 * matches the one this session was built against. The action opens the
 * safety number so the change can be checked out of band.
 */
export function IdentityChangedBanner({ chatId, top }: { chatId: string; top: number }) {
  const { colors } = useTheme();
  const label = t('chat.identity_changed');

  return (
    <Pressable
      onPress={() => router.push(`/chat-info/${chatId}`)}
      style={({ pressed }) => [
        styles.banner,
        { top: top + Spacing.sm, backgroundColor: colors.surfaceElevated, borderColor: colors.warning },
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${label}. ${t('chat.identity_changed_action')}`}
    >
      <Ionicons name="warning" size={16} color={colors.warning} />
      <Text style={[styles.text, { color: colors.text }]}>{label}</Text>
      <Text style={[styles.action, { color: colors.primary }]}>{t('chat.identity_changed_action')}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    left: Spacing.md,
    right: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    zIndex: 3,
  },
  pressed: { opacity: 0.75 },
  text: { ...Typography.caption, flex: 1 },
  action: { ...Typography.caption },
});
