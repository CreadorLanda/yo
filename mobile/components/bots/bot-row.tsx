import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { VerificationBadge, badgeKind } from '@/components/ui/verification-badge';
import { Spacing, Typography } from '@/constants/theme';
import type { BotDTO } from '@/data/api/bots';
import { useTheme } from '@/hooks/use-theme';

/** A bot in a list: the directory, and choosing one for a group. */
export function BotRow({ bot, meta, first, onPress }: { bot: BotDTO; meta?: string; first?: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.row,
        !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
        pressed && { backgroundColor: colors.surfaceMuted },
      ]}
    >
      <Avatar uri={bot.avatar_url} id={bot.id} username={bot.username} size={44} />
      <View style={styles.text}>
        <View style={styles.nameRow}>
          <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
            {bot.display_name}
          </Text>
          <VerificationBadge kind={badgeKind(bot)} name={bot.display_name} size={15} interactive={false} />
        </View>
        {bot.description ? (
          <Text style={[styles.sub, { color: colors.textSecondary }]} numberOfLines={2}>
            {bot.description}
          </Text>
        ) : null}
        <Text style={[styles.sub, { color: colors.textMuted }]} numberOfLines={1}>
          {meta ? `@${bot.username} · ${meta}` : `@${bot.username}`}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md },
  text: { flex: 1, gap: Spacing.xxs },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  name: { ...Typography.bodyStrong, flexShrink: 1 },
  sub: { ...Typography.caption },
});
