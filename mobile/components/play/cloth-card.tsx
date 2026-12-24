import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { ClothGround } from '@/components/play/cloth-ground';
import { GameName } from '@/components/play/game-name';
import { useTable } from '@/components/play/table-theme';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { PlayColors, Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import type { PlayPerson } from '@/data/api/play';
import { FOLD_PLAYERS } from '@/data/play-list';
import type { ClothId } from '@/data/play-theme';
import { withAlpha } from '@/data/theme-model';

/**
 * An invitation to a game, in a chat or on a story: a patch of its cloth, the
 * seats with who has them, and the way in. All of it is one button.
 */
export function ClothCard({ game, people, seats = FOLD_PLAYERS[game].max ?? people.length, line, label, width, large, busy, off, disabled, name, onPress, onLongPress }: {
  game: ClothId;
  people: readonly Pick<PlayPerson, 'user_id' | 'username' | 'avatar'>[];
  /** How many it has; left out, as many as the game takes. */
  seats?: number;
  /** What is going on at the table. */
  line: string;
  /** What a tap does, or why it does nothing. */
  label: string;
  /** Left out, it takes what holds it, up to a story's. */
  width?: number;
  large?: boolean;
  busy?: boolean;
  /** There is no way in: the button says so and is not one. */
  off?: boolean;
  disabled?: boolean;
  /** What a screen reader says for all of it. */
  name: string;
  onPress: () => void;
  onLongPress?: () => void;
}) {
  const c = useTable().cloth[game];
  const [inner, setInner] = useState(0);
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled || busy || off}
      style={({ pressed }) => [styles.card, large && styles.large, { width: width ?? '100%' }, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={name}
      aria-disabled={!!off}
      aria-busy={!!busy}
    >
      <ClothGround cloth={c} />
      <View onLayout={(e) => setInner(e.nativeEvent.layout.width)}>
        <GameName id={game} size={large ? 44 : 34} color={c.ink} room={inner} />
      </View>
      <View style={styles.seats}>
        {Array.from({ length: seats }, (_, i) => people[i]).map((p, i) =>
          p ? (
            <Avatar key={p.user_id} uri={p.avatar} id={p.user_id} username={p.username} size={SEAT} />
          ) : (
            <View key={i} style={[styles.free, { borderColor: c.ink }]} />
          ),
        )}
      </View>
      <Text style={[Typography.callout, styles.line, { color: c.ink }]}>{line}</Text>
      <View style={[styles.go, off ? { backgroundColor: withAlpha(c.ink, 0.16) } : [styles.sewn, { backgroundColor: c.call }]]}>
        {busy ? (
          <ActivityIndicator size="small" color={c.callInk} />
        ) : (
          <Text style={[Typography.bodyStrong, styles.label, { color: off ? c.ink : c.callInk }]}>{label}</Text>
        )}
      </View>
    </Pressable>
  );
}

const SEAT = 38;
const styles = StyleSheet.create({
  card: { borderRadius: Radii.lg, paddingTop: Spacing.xl, paddingHorizontal: 14, paddingBottom: Spacing.lg, overflow: 'hidden' },
  large: { maxWidth: 320, borderRadius: Radii.xl, paddingHorizontal: Spacing.xl - Spacing.xs, paddingBottom: Spacing.xl - Spacing.xs },
  pressed: { opacity: 0.92 },
  seats: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: Spacing.sm, marginBottom: Spacing.sm },
  free: { width: SEAT, height: SEAT, borderRadius: SEAT / 2, borderWidth: 2, borderStyle: 'dashed', opacity: 0.75 },
  line: { fontWeight: '600' },
  go: { minHeight: Sizes.control, borderRadius: Radii.lg, marginTop: 14, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, alignItems: 'center', justifyContent: 'center' },
  sewn: { boxShadow: `0 4px 0 ${withAlpha(PlayColors.goldInk, 0.2)}` },
  label: { textAlign: 'center' },
});
