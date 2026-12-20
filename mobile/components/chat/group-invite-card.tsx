import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useInvitePreview } from '@/data/invite-preview-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * A group invite link in a message, drawn as the group (#581): photo, name,
 * member count and one action. Tapping opens the invite screen, which joins
 * only on its own button, or the chat when already a member.
 */
export function GroupInviteCard({
  code,
  url,
  mine,
  onOpen,
}: {
  code: string;
  url: string;
  mine: boolean;
  onOpen: (url: string) => void;
}) {
  const { colors, chat } = useTheme();
  const preview = useInvitePreview(code);
  const text = mine ? chat.textMine || colors.onPrimary : chat.textTheirs || colors.text;
  const meta = mine ? chat.metaMine || colors.onPrimary : chat.metaTheirs || colors.textMuted;
  const accent = mine ? chat.textMine || colors.onPrimary : colors.primary;
  const group = preview.state === 'found' ? preview.group : null;
  const missing = preview.state === 'missing';
  if (preview.state === 'failed') return null;

  return (
    <Pressable
      onPress={() => onOpen(url)}
      disabled={preview.state === 'loading'}
      accessibilityRole="button"
      accessibilityLabel={group ? `${t('group_invite.card_label')}: ${group.title}` : t('group_invite.card_label')}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: mine ? 'rgba(0,0,0,0.12)' : colors.surfaceMuted, opacity: pressed ? 0.8 : 1 },
      ]}
    >
      <View style={styles.row}>
        {group ? (
          <Avatar uri={group.avatar_url} id={group.group_id} username={group.title} size={48} />
        ) : (
          <View style={[styles.placeholder, { backgroundColor: mine ? 'rgba(0,0,0,0.12)' : colors.border }]}>
            {missing ? (
              <Ionicons name="link-outline" size={22} color={meta} />
            ) : (
              <ActivityIndicator size="small" color={meta} />
            )}
          </View>
        )}
        <View style={styles.body}>
          <Text style={[styles.kicker, { color: accent }]} numberOfLines={1}>
            {t('group_invite.card_label')}
          </Text>
          <Text style={[styles.title, { color: text }]} numberOfLines={2}>
            {group ? group.title : missing ? t('group_invite.invalid') : t('group_invite.loading')}
          </Text>
          {group ? (
            <Text style={[styles.meta, { color: meta }]} numberOfLines={1}>
              {t(group.member_count === 1 ? 'group_invite.members_one' : 'group_invite.members', { count: group.member_count })}
            </Text>
          ) : null}
        </View>
      </View>
      {group ? (
        <View style={[styles.action, { borderTopColor: mine ? 'rgba(255,255,255,0.25)' : colors.border }]}>
          <Text style={[styles.actionLabel, { color: accent }]}>
            {group.is_member ? t('group_invite.card_open') : t('group_invite.card_view')}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radii.md,
    overflow: 'hidden',
    marginTop: Spacing.xs,
    marginBottom: Spacing.xs,
    minWidth: 220,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.sm },
  placeholder: { width: 48, height: 48, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 2 },
  kicker: { ...Typography.micro },
  title: { ...Typography.bodyStrong, fontSize: 15, lineHeight: 20 },
  meta: { ...Typography.caption },
  action: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: Spacing.sm, alignItems: 'center' },
  actionLabel: { ...Typography.label },
});
