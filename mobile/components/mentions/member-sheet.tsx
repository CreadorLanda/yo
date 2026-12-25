import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BotBadge } from '@/components/bots/bot-badge';
import { Avatar } from '@/components/ui/avatar';
import { SheetModal } from '@/components/ui/sheet';
import { SheetEdge } from '@/components/ui/sheet-edge';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { MemberAction } from '@/data/member-actions';
import type { Mentionable } from '@/data/mentions';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

const ACTION_ICON: Record<MemberAction, keyof typeof Ionicons.glyphMap> = {
  make_admin: 'shield-checkmark-outline',
  make_moderator: 'shield-half-outline',
  make_publisher: 'create-outline',
  demote: 'arrow-down-circle-outline',
  remove: 'person-remove-outline',
};

/**
 * The card that rises when someone is tapped — a mention, a name (#374).
 * Who they are and a way to message them; for an admin, also what an admin
 * can do to them here.
 */
export function MemberSheet({
  person,
  isMe,
  actions,
  onMessage,
  onAction,
  onClose,
}: {
  person: Mentionable | null;
  isMe: boolean;
  actions: MemberAction[];
  onMessage?: () => void;
  onAction: (a: MemberAction) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const role =
    person?.role === 'owner'
      ? t('mentions.role_owner')
      : person?.role === 'admin'
        ? t('mentions.role_admin')
        : person?.role === 'moderator'
          ? t('mentions.role_moderator')
          : person?.role === 'publisher'
            ? t('mentions.role_publisher')
            : null;
  return (
    <SheetModal visible={!!person} onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.close')} />
      {person ? (
        <SafeAreaView edges={['bottom']} style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <SheetEdge />
          <View style={[styles.grabber, { backgroundColor: colors.border }]} />
          <View style={styles.hero}>
            <Avatar uri={person.avatarUri} id={person.id} username={person.username} size={72} />
            <View style={styles.nameRow}>
              <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                {person.name}
              </Text>
              {person.isBot ? <BotBadge /> : null}
            </View>
            <Text style={[styles.handle, { color: colors.textSecondary }]}>@{person.username}</Text>
            {role ? (
              <View style={[styles.chip, { backgroundColor: colors.surfaceMuted }]}>
                <Text style={[styles.chipText, { color: colors.textSecondary }]}>{role}</Text>
              </View>
            ) : null}
          </View>

          {!isMe && onMessage ? (
            <Pressable
              onPress={onMessage}
              accessibilityRole="button"
              style={({ pressed }) => [styles.primary, { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 }]}
            >
              <Ionicons name="chatbubble-ellipses-outline" size={18} color={colors.onPrimary} />
              <Text style={[styles.primaryText, { color: colors.onPrimary }]}>{t('mentions.message')}</Text>
            </Pressable>
          ) : null}

          {actions.length ? (
            <View style={[styles.list, { backgroundColor: colors.surfaceMuted }]}>
              {actions.map((a, i) => {
                const tint = a === 'remove' ? colors.danger : colors.text;
                return (
                  <Pressable
                    key={a}
                    onPress={() => onAction(a)}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.row,
                      i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Ionicons name={ACTION_ICON[a]} size={20} color={tint} />
                    <Text style={[styles.rowText, { color: tint }]}>{t(`mentions.action_${a}`)}</Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </SafeAreaView>
      ) : null}
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: Radii.xxl,
    borderTopRightRadius: Radii.xxl,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.lg,
    gap: Spacing.lg,
    maxWidth: 560,
    alignSelf: 'center',
    width: '100%',
  },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center' },
  hero: { alignItems: 'center', gap: Spacing.xs },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, marginTop: Spacing.sm },
  name: { ...Typography.h3, flexShrink: 1 },
  handle: { ...Typography.callout },
  chip: { paddingHorizontal: Spacing.md, paddingVertical: 2, borderRadius: Radii.pill, marginTop: Spacing.xs },
  chipText: { ...Typography.label },
  primary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, paddingVertical: Spacing.md, borderRadius: Radii.lg },
  primaryText: { ...Typography.bodyStrong },
  list: { borderRadius: Radii.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  rowText: { ...Typography.body },
});
