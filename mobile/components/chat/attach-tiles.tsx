import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';

import { Frost } from '@/components/chat/frost';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type AttachTile<K extends string> = { key: K; icon: keyof typeof Ionicons.glyphMap; label: string; color?: string };

/** What "+" offers, over the field: for a conversation with few things to send. */
export function AttachTiles<K extends string>({ tiles, onPick }: { tiles: AttachTile<K>[]; onPick: (key: K) => void }) {
  const { colors, chat, isDark } = useTheme();
  return (
    <Animated.View entering={FadeInDown.duration(160)} exiting={FadeOutDown.duration(120)} style={styles.card}>
      <Frost color={chat.inputBg || colors.surface} dark={isDark} />
      {tiles.map((tile) => (
        <Pressable
          key={tile.key}
          onPress={() => onPick(tile.key)}
          style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={tile.label}
        >
          <View style={[styles.pill, { backgroundColor: colors.surfaceMuted }]}>
            <Ionicons name={tile.icon} size={24} color={tile.color ?? colors.primary} />
          </View>
          <Text style={[styles.name, { color: colors.textSecondary }]} numberOfLines={2}>
            {tile.label}
          </Text>
        </Pressable>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginHorizontal: Spacing.sm,
    marginBottom: Spacing.xs,
    paddingVertical: Spacing.md,
    borderRadius: Radii.xl,
    overflow: 'hidden',
  },
  tile: { flex: 1, alignItems: 'center', gap: Spacing.xs, paddingHorizontal: Spacing.xs },
  pressed: { opacity: 0.6 },
  pill: { width: 52, height: 52, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  name: { ...Typography.caption },
});
