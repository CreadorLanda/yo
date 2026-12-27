import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { threadStyles } from '@/components/chat/thread-styles';
import { ChannelCover, ChannelLogo } from '@/components/ui/channel-art';
import { Text } from '@/components/ui/text';
import { VerificationBadge, badgeKind } from '@/components/ui/verification-badge';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { ManagedChannel } from '@/data/channel-store';
import { formatCount } from '@/data/format-count';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** What a channel is, over its first post: where any chat says how it is protected. */
export function ChannelIntro({ channel }: { channel: ManagedChannel }) {
  const { colors, chat } = useTheme();
  const soft = chat.systemText || colors.textSecondary;
  const who = channel.settings?.whoCanPost;
  return (
    <View style={threadStyles.threadHeader}>
      <Pressable
        onPress={() => router.push(`/channel-info/${channel.id}`)}
        style={({ pressed }) => [styles.card, { backgroundColor: chat.bubbleTheirs || colors.surface }, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`${channel.name}. ${t('channel.info_title')}`}
      >
        <ChannelCover url={channel.coverUri} handle={channel.handle} style={styles.cover} />
        <ChannelLogo
          url={channel.avatarUri}
          name={channel.name}
          handle={channel.handle}
          size={64}
          style={[styles.logo, { borderColor: chat.bubbleTheirs || colors.surface }]}
        />
        <View style={styles.words}>
          <View style={styles.nameRow}>
            <Text style={[Typography.h3, styles.shrink, { color: chat.textTheirs || colors.text }]} numberOfLines={1}>
              {channel.name}
            </Text>
            <VerificationBadge kind={badgeKind(channel)} name={channel.name} size={18} animated />
          </View>
          <Text style={[Typography.caption, { color: colors.textSecondary }]} numberOfLines={1}>
            {channel.handle} · {t('channel.members', { count: formatCount(channel.members) })}
          </Text>
          {channel.description ? (
            <Text style={[Typography.callout, styles.about, { color: chat.textTheirs || colors.text }]} numberOfLines={4}>
              {channel.description}
            </Text>
          ) : null}
        </View>
      </Pressable>
      <View style={[threadStyles.e2eNotice, { backgroundColor: chat.systemBg || colors.surface }]}>
        <Ionicons name="megaphone-outline" size={12} color={soft} />
        <Text style={[threadStyles.e2eNoticeText, { color: soft }]}>
          {who === 'everyone' ? t('channel_create.post_everyone_hint') : who === 'publishers' ? t('channel_create.post_publishers_hint') : t('channel.admins_only')}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: '88%', maxWidth: 380, alignSelf: 'center', borderRadius: Radii.xl, overflow: 'hidden', marginBottom: Spacing.md },
  pressed: { opacity: 0.85 },
  cover: { height: 104, width: '100%' },
  logo: { alignSelf: 'center', marginTop: -32, borderWidth: 3 },
  words: { alignItems: 'center', gap: Spacing.xxs, paddingHorizontal: Spacing.lg, paddingTop: Spacing.xs, paddingBottom: Spacing.lg },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  shrink: { flexShrink: 1 },
  about: { textAlign: 'center', marginTop: Spacing.xs },
});
