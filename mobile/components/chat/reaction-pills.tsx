import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Radii, Typography } from '@/constants/theme';
import { withAlpha } from '@/data/theme-model';
import { useTheme } from '@/hooks/use-theme';

/**
 * The reactions to a message, in one capsule on its lower edge, at the corner
 * the time is not in. Each is its own button: tapping one adds or takes mine.
 */
export function ReactionPills({
  reactions,
  onReact,
}: {
  reactions: { emoji: string; count: number; mine: boolean }[];
  onReact: (emoji: string) => void;
}) {
  const { colors, chat, metrics } = useTheme();
  const k = metrics.reactionScale;
  return (
    <View style={[styles.capsule, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
      {/* The incoming bubble's colour on a solid ground: it can be glass, and
          this sits on the edge of another bubble. */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: chat.bubbleTheirs || colors.surface }]} />
      {reactions.map((r) => (
        <Pressable
          key={r.emoji}
          onPress={() => onReact(r.emoji)}
          hitSlop={{ top: 8, bottom: 8 }}
          accessibilityRole="button"
          accessibilityState={{ selected: r.mine }}
          accessibilityLabel={`${r.emoji} ${r.count}`}
          style={({ pressed }) => [
            styles.one,
            r.mine && { backgroundColor: withAlpha(colors.primary, 0.2) },
            pressed && styles.pressed,
          ]}
        >
          <Text style={{ fontSize: 14 * k, lineHeight: 19 * k }}>{r.emoji}</Text>
          {r.count > 1 ? (
            <Text style={[styles.count, { color: r.mine ? colors.primary : colors.textSecondary }]}>{r.count}</Text>
          ) : null}
        </Pressable>
      ))}
    </View>
  );
}

/** How far the capsule climbs over the bubble, which makes that much room. */
export const REACTION_OVERLAP = 10;

const styles = StyleSheet.create({
  capsule: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignSelf: 'flex-start',
    marginTop: -REACTION_OVERLAP,
    marginLeft: 10,
    marginBottom: 2,
    padding: 2,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
  },
  one: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: Radii.pill,
  },
  pressed: { opacity: 0.6 },
  count: { ...Typography.micro, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
