import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { BotBadge } from '@/components/bots/bot-badge';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { Spacing, Typography } from '@/constants/theme';
import type { Mentionable } from '@/data/mentions';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * The list `@` opens above a composer (#374): the people who can be
 * mentioned here, filtered as the person types.
 */
export function MentionPopover({ people, onPick }: { people: Mentionable[]; onPick: (p: Mentionable) => void }) {
  const { colors } = useTheme();
  if (!people.length) return null;
  return (
    <View
      style={[styles.wrap, { backgroundColor: colors.surface, borderTopColor: colors.divider }]}
      accessibilityRole="menu"
      accessibilityLabel={t('mentions.list_a11y')}
    >
      <ScrollView keyboardShouldPersistTaps="always" style={styles.scroll}>
        {people.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => onPick(p)}
            accessibilityRole="menuitem"
            accessibilityLabel={`${p.name}, @${p.username}`}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceMuted }]}
          >
            <Avatar uri={p.avatarUri} id={p.id} username={p.username} size={32} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={styles.head}>
                <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                  {p.name}
                </Text>
                {p.isBot ? <BotBadge /> : null}
              </View>
              <Text style={[styles.handle, { color: colors.textSecondary }]} numberOfLines={1}>
                @{p.username}
              </Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderTopWidth: StyleSheet.hairlineWidth },
  scroll: { maxHeight: 240 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  name: { ...Typography.bodyStrong, flexShrink: 1 },
  handle: { ...Typography.caption },
});
