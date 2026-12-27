import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { bubbleInk } from '@/data/bubble-ink';
import { appAlert } from '@/data/dialog-store';
import { formatCount } from '@/data/format-count';
import { isLegacyGamePayload } from '@/data/game';
import { useRunningLives } from '@/data/live-store';
import type { ChannelPost } from '@/data/mock';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** Something to go into, in the bubble of the post that tells of it. */
function Card({ icon, title, hint, badge, mine, tint, off, end, onPress }: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  hint: string;
  badge?: ReactNode;
  mine: boolean;
  tint?: string;
  off?: boolean;
  end?: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
}) {
  const { colors, chat } = useTheme();
  const ink = bubbleInk(colors, chat, mine);
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.card, { backgroundColor: ink.fill }, off && styles.off, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${hint}`}
    >
      <View style={[styles.disc, { backgroundColor: tint ?? ink.accent }]}>
        <Ionicons name={icon} size={20} color={tint ? colors.onPrimary : ink.onAccent} />
      </View>
      <View style={styles.words}>
        <View style={styles.line}>
          {badge}
          <Text style={[Typography.label, styles.shrink, { color: ink.text }]} numberOfLines={1}>{title}</Text>
        </View>
        <Text style={[Typography.caption, { color: ink.soft }]} numberOfLines={2}>{hint}</Text>
      </View>
      {end ? <Ionicons name={end} size={24} color={ink.accent} /> : null}
    </Pressable>
  );
}

export function GameCard({ post, mine, onOpen }: { post: ChannelPost; mine: boolean; onOpen: () => void }) {
  const old = isLegacyGamePayload(post.gamePayload);
  const open = !!post.gamePayload && !old;
  return (
    <Card
      icon="game-controller"
      title={`${t('channel_post.kind_game')} · ${t('game.title')}`}
      hint={old ? t('game.legacy') : open ? t('channel_post.tap_join') : t('game.channels_unsupported')}
      mine={mine}
      end={open ? 'play-circle' : undefined}
      onPress={open ? onOpen : undefined}
    />
  );
}

/**
 * A post is a record, the broadcast is the thing: this opens the one that is on
 * air in the channel, and says so when there is none.
 */
export function LiveCard({ post, channelId, mine }: { post: ChannelPost; channelId: string; mine: boolean }) {
  const { colors } = useTheme();
  const live = useRunningLives().find((l) => l.channel_id === channelId);
  const video = post.type === 'live';
  return (
    <Card
      icon={video ? 'radio' : 'mic'}
      title={t(video ? 'channel_post.kind_live' : 'channel_post.kind_voice')}
      hint={live ? t('live.watching', { count: live.viewers }) : t('live.ended_already')}
      badge={
        live ? (
          <View style={[styles.onAir, { backgroundColor: colors.danger }]}>
            <Text style={[Typography.micro, styles.onAirText, { color: colors.onPrimary }]}>{t('live.badge')}</Text>
          </View>
        ) : null
      }
      mine={mine}
      tint={video ? colors.danger : undefined}
      off={!live}
      end="enter-outline"
      onPress={() => (live ? router.push(`/live/${live.id}`) : appAlert(t('channel_post.kind_live'), t('live.ended_already')))}
    />
  );
}

/** What people said about a post, and the way to pass it on. */
export function PostFoot({ count, mine, onComments, onForward }: {
  count: number;
  mine: boolean;
  /** Absent where comments are off. */
  onComments?: () => void;
  onForward: () => void;
}) {
  const { colors, chat } = useTheme();
  const ink = bubbleInk(colors, chat, mine);
  const words = count === 0 ? t('channel.comment') : count === 1 ? t('channel.one_comment') : t('channel.many_comments', { count: formatCount(count) });
  return (
    <View style={[styles.foot, { borderTopColor: ink.line }]}>
      {onComments ? (
        <Pressable onPress={onComments} hitSlop={6} style={({ pressed }) => [styles.comments, pressed && styles.pressed]} accessibilityRole="button">
          <Ionicons name="chatbubble-ellipses-outline" size={16} color={ink.accent} />
          <Text style={[Typography.label, { color: ink.accent }]}>{words}</Text>
        </Pressable>
      ) : (
        <View style={styles.comments} />
      )}
      <Pressable onPress={onForward} hitSlop={10} style={({ pressed }) => pressed && styles.pressed} accessibilityRole="button" accessibilityLabel={t('chat.forward')}>
        <Ionicons name="arrow-redo-outline" size={18} color={ink.accent} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minWidth: 220,
    padding: Spacing.sm,
    borderRadius: Radii.md,
    marginBottom: Spacing.xs,
  },
  off: { opacity: 0.65 },
  pressed: { opacity: 0.6 },
  disc: { width: 40, height: 40, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  shrink: { flexShrink: 1 },
  onAir: { paddingHorizontal: 6, borderRadius: Radii.pill },
  onAirText: { fontWeight: '700' },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minWidth: 160,
    marginTop: Spacing.xs,
    paddingTop: 7,
    paddingBottom: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  comments: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
});
