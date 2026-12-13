import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/ui/avatar';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { AnonConversation } from '@/data/api/anon';
import { anonInviteToken } from '@/data/anon-link';
import { conversationTitle, dmPeer, ttlLabel } from '@/data/anon-model';
import { refreshAnon, useAnonConversations } from '@/data/anon-store';
import { appAlert, appPrompt } from '@/data/dialog-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** Anonymous conversations and invitations (#514). */
export default function AnonListScreen() {
  const { colors, isDark } = useTheme();
  const { conversations } = useAnonConversations();

  useFocusEffect(
    useCallback(() => {
      void refreshAnon();
    }, []),
  );

  const joinWithLink = () =>
    appPrompt(t('anon_conv.join_link'), {
      placeholder: t('anon_conv.join_link_prompt'),
      submitLabel: t('anon_conv.join'),
      cancelLabel: t('common.cancel'),
      onSubmit: (text: string) => {
        const token = anonInviteToken(text);
        if (!token) {
          appAlert(t('anon_conv.join_link'), t('anon_conv.join_link_invalid'));
          return false;
        }
        router.push({ pathname: '/anon/join', params: { token } });
        return true;
      },
    });

  const open = (c: AnonConversation) => {
    if (c.me.status === 'invited') {
      router.push({ pathname: '/anon/join', params: { id: c.id, title: c.title ?? '' } });
      return;
    }
    router.push(`/anon/${c.id}`);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <ScreenBackdrop />
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('common.back')}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={[styles.title, { color: colors.text }]}>{t('anon_conv.title')}</Text>
        <View style={{ width: 26 }} />
      </View>

      <View style={[styles.notice, { backgroundColor: colors.surfaceMuted }]}>
        <Ionicons name="lock-open-outline" size={16} color={colors.textSecondary} />
        <Text style={[styles.noticeText, { color: colors.textSecondary }]}>{t('anon_conv.not_e2ee')}</Text>
      </View>

      <View style={styles.actions}>
        <Pressable
          onPress={() => router.push('/anon/new')}
          style={[styles.action, { backgroundColor: colors.primary }]}
          accessibilityRole="button"
        >
          <Ionicons name="add" size={18} color={colors.onPrimary} />
          <Text style={[styles.actionText, { color: colors.onPrimary }]}>{t('anon_conv.new_group')}</Text>
        </Pressable>
        <Pressable
          onPress={joinWithLink}
          style={[styles.action, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }]}
          accessibilityRole="button"
        >
          <Ionicons name="link" size={18} color={colors.primary} />
          <Text style={[styles.actionText, { color: colors.text }]}>{t('anon_conv.join_link')}</Text>
        </Pressable>
      </View>

      <FlatList
        data={conversations}
        keyExtractor={(c) => c.id}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="eye-off-outline" size={40} color={colors.textMuted} />
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>{t('anon_conv.empty')}</Text>
          </View>
        }
        ItemSeparatorComponent={() => <View style={[styles.sep, { backgroundColor: colors.divider }]} />}
        renderItem={({ item }) => {
          const peer = item.kind === 'dm' ? dmPeer(item) : undefined;
          const invited = item.me.status === 'invited';
          return (
            <Pressable
              onPress={() => open(item)}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceMuted }]}
              accessibilityRole="button"
            >
              {peer && !peer.anonymous ? (
                <Avatar uri={peer.avatar_uri} id={peer.user_id} username={peer.username} size={48} />
              ) : (
                <View style={[styles.mask, { backgroundColor: colors.surfaceMuted }]}>
                  <Ionicons name={item.kind === 'group' ? 'people' : 'eye-off'} size={22} color={colors.textSecondary} />
                </View>
              )}
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                  {conversationTitle(item)}
                </Text>
                <Text style={[styles.sub, { color: colors.textSecondary }]} numberOfLines={1}>
                  {invited ? t('anon_conv.invited') : item.preview || t('anon_conv.disappear', { ttl: ttlLabel(item.ttl_seconds) })}
                </Text>
              </View>
              {item.unread > 0 ? (
                <View style={[styles.badge, { backgroundColor: colors.primary }]}>
                  <Text style={[styles.badgeText, { color: colors.onPrimary }]}>{item.unread}</Text>
                </View>
              ) : (
                <Text style={[styles.ttl, { color: colors.textMuted }]}>{ttlLabel(item.ttl_seconds)}</Text>
              )}
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { ...Typography.h3 },
  notice: {
    flexDirection: 'row',
    gap: Spacing.sm,
    margin: Spacing.lg,
    marginBottom: 0,
    padding: Spacing.md,
    borderRadius: Radii.lg,
  },
  noticeText: { ...Typography.caption, flex: 1 },
  actions: { flexDirection: 'row', gap: Spacing.sm, padding: Spacing.lg },
  action: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    minHeight: 44,
    borderRadius: Radii.lg,
  },
  actionText: { ...Typography.label },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  mask: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  name: { ...Typography.bodyStrong },
  sub: { ...Typography.callout },
  ttl: { ...Typography.micro },
  badge: { minWidth: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { ...Typography.micro },
  sep: { height: StyleSheet.hairlineWidth, marginLeft: 76 },
  empty: { alignItems: 'center', gap: Spacing.sm, paddingTop: Spacing.xxl },
  emptyText: { ...Typography.callout },
});
