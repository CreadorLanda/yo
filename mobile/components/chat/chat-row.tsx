import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { alike } from '@/data/alike';
import { PreviewLine } from '@/components/chat/preview-line';
import { AppMark } from '@/components/connections/app-logo';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { VerificationBadge, badgeKind } from '@/components/ui/verification-badge';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { unreadOf } from '@/data/chat-wears';
import { stripFormatting } from '@/data/formatting';
import { inboxAppName, replyWindow } from '@/data/inbox-window';
import type { ChatPreview } from '@/data/mock';
import { countParts } from '@/data/person-counts';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * A conversation in a list. One from Instagram or Facebook (#337) is drawn the
 * same, with the app's mark on the picture and the time left to answer it.
 */
type Props = { chat: ChatPreview; now: number; onManage: (chat: ChatPreview) => void };

/** The list makes its rows again for anything that happens in it. One that says the same as before is not drawn again; the clock only matters where there is time left to answer. */
export const sameRow = (a: Props, b: Props): boolean =>
  a.onManage === b.onManage && (a.now === b.now || !b.chat.outside) && (a.chat === b.chat || alike(a.chat, b.chat));

export const ChatRow = memo(function ChatRow({ chat, now, onManage }: Props) {
  const { colors, layout, canvas, chat: chrome } = useTheme();
  const badge = unreadOf(chrome, colors);
  // The theme creator has always offered this knob; the list never read it.
  const avatar = layout.listAvatarSize || Sizes.listAvatar;
  const unread = chat.unreadCount > 0;
  // One count per person: messages, unseen stories and missed calls together (#503).
  const waiting = chat.counts?.total ?? chat.unreadCount;
  const { outside } = chat;
  // Instagram and Facebook only take an answer for 24 hours.
  const left = outside ? replyWindow(outside, now) : null;
  const soon = !!left?.open && left.soon;
  return (
    <Pressable
      onPress={() => (outside ? router.push({ pathname: '/inbox/[id]', params: { id: chat.id } }) : router.push(`/chat/${chat.id}`))}
      onLongPress={() => onManage(chat)}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: canvas },
        pressed && [styles.rowPressed, { backgroundColor: colors.surfaceMuted }],
      ]}
      accessibilityRole="button"
      accessibilityLabel={
        outside && left
          ? `${t('chats.open_chat', { name: chat.name })}, ${inboxAppName(outside.app)}, ${left.open ? t('inbox.window_left', { left: left.left }) : t('inbox.closed_short')}`
          : t('chats.open_chat', { name: chat.name })
      }
    >
      <View>
        {/* Falls back to a generated face rather than an empty circle —
            a list of grey circles is a list you cannot read at a glance. */}
        <Avatar
          uri={chat.avatarUri}
          id={chat.peerUserId ?? chat.id}
          username={chat.name}
          size={avatar}
        />
        {outside ? (
          <View style={[styles.groupBadge, styles.appBadge, { backgroundColor: colors.surface, borderColor: colors.background }]}>
            <AppMark app={outside.app} size={14} />
          </View>
        ) : chat.isGroup ? (
          <View style={[styles.groupBadge, { backgroundColor: colors.primary, borderColor: colors.background }]}>
            <Ionicons name="people" size={11} color={colors.onPrimary} />
          </View>
        ) : chat.online && layout.showOnlineDot ? (
          <View
            style={[
              styles.onlineDot,
              { backgroundColor: colors.success, borderColor: colors.background },
            ]}
          />
        ) : null}
        {chat.isPending ? (
          <View style={[styles.groupBadge, { backgroundColor: colors.warning, borderColor: colors.background }]}>
            <Ionicons name="person-add" size={10} color="#FFFFFF" />
          </View>
        ) : null}
      </View>

      <View style={styles.rowText}>
        <View style={styles.rowTop}>
          <View style={styles.nameLine}>
            <Text
              style={[styles.name, { color: colors.text }, unread && styles.nameUnread]}
              numberOfLines={1}
            >
              {chat.name}
            </Text>
            <VerificationBadge kind={badgeKind(chat)} size={15} interactive={false} />
          </View>
          <Text
            style={[
              styles.time,
              { color: colors.textMuted },
              unread && [styles.timeUnread, { color: colors.primary }],
            ]}
          >
            {chat.timestamp}
          </Text>
        </View>
        {chat.lastMessage || left || waiting > 0 || chat.pinned || chat.muted || chat.hasMention ? (
        <View style={styles.rowBottom}>
          <PreviewLine
            icon={chat.lastMessageIcon}
            text={stripFormatting(chat.lastMessage)}
            style={[
              styles.preview,
              { color: colors.textSecondary },
              unread && [styles.previewUnread, { color: colors.text }],
            ]}
            numberOfLines={2}
          />
          <View style={styles.badges}>
            {left ? (
              <View style={styles.left}>
                <Ionicons name={left.open ? 'time-outline' : 'lock-closed-outline'} size={13} color={soon ? colors.danger : colors.textMuted} />
                {left.open ? (
                  <Text style={[styles.time, { color: soon ? colors.text : colors.textMuted }, soon && styles.soon]}>{left.left}</Text>
                ) : null}
              </View>
            ) : null}
            {chat.pinned ? (
              <Ionicons name="pin" size={14} color={colors.textMuted} />
            ) : null}
            {chat.muted ? (
              <Ionicons name="volume-mute" size={14} color={colors.textMuted} />
            ) : null}
            {chat.hasMention ? (
              <View
                style={[styles.unreadBadge, { backgroundColor: badge.ground }]}
                accessibilityLabel={t('chats.mentioned_you')}
              >
                <Text style={[styles.unreadBadgeText, { color: badge.ink }]}>@</Text>
              </View>
            ) : null}
            {/* With none, the bold name says it. */}
            {waiting > 0 && layout.unreadBadgeStyle !== 'none' ? (
              <View
                style={[layout.unreadBadgeStyle === 'dot' ? styles.unreadDot : styles.unreadBadge, { backgroundColor: badge.ground }]}
                accessibilityLabel={countParts(chat.counts ?? { messages: chat.unreadCount, stories: 0, calls: 0, total: waiting })
                  .map((p) => t(p.key, { n: p.n }))
                  .join(', ')}
              >
                {layout.unreadBadgeStyle === 'dot' ? null : <Text style={[styles.unreadBadgeText, { color: badge.ink }]}>{waiting}</Text>}
              </View>
            ) : null}
          </View>
        </View>
        ) : null}
      </View>
    </Pressable>
  );
}, sameRow);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    minHeight: 80,
    paddingVertical: 10,
  },
  rowPressed: {},
  onlineDot: {
    position: 'absolute',
    right: 1,
    bottom: 1,
    width: 13,
    height: 13,
    borderRadius: Radii.pill,
    borderWidth: 2,
  },
  groupBadge: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 20,
    height: 20,
    borderRadius: Radii.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appBadge: { width: 22, height: 22, right: -3, bottom: -3 },
  rowText: { flex: 1, gap: Spacing.xxs },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  nameLine: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.xxs },
  name: {
    ...Typography.name,
    flexShrink: 1,
  },
  nameUnread: {},
  time: { ...Typography.caption, fontVariant: ['tabular-nums'] },
  timeUnread: { fontWeight: '600' },
  rowBottom: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  preview: { ...Typography.callout, flex: 1 },
  previewUnread: {},
  badges: { minHeight: 22, flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  soon: { fontWeight: '600' },
  left: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  unreadBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: Radii.pill,
    paddingHorizontal: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadDot: { width: 11, height: 11, borderRadius: Radii.pill, marginHorizontal: 5 },
  unreadBadgeText: {
    ...Typography.micro,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
