import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { StillArt } from '@/components/play/game-art';
import { useTable } from '@/components/play/table-theme';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import type { PlayPerson } from '@/data/api/play';
import { FOLD_PLAYERS, foldNameKey } from '@/data/play-list';
import type { GameKind } from '@/data/play-theme';
import { useSize } from '@/hooks/use-size';
import { t } from '@/i18n';

/**
 * An invitation to a game, in a chat or on a story: its pieces, its name, who
 * is there, and the way in. All of it is one button, on the theme's own ground.
 */
export function GameCard({ game, people, seats = FOLD_PLAYERS[game].max ?? people.length, line, label, width, large, busy, off, disabled, name, onPress, onLongPress }: {
  game: GameKind;
  people: readonly Pick<PlayPerson, 'user_id' | 'username' | 'avatar'>[];
  /** How many it has: while one is free, it is shown. Left out, as many as the game takes. */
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
  const c = useTable();
  const { size, ref, onLayout } = useSize();
  const inner = Math.round(size.w);
  const here = people.slice(0, MOST);
  const art = large ? 104 : 84;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled || busy || off}
      style={({ pressed }) => [styles.card, large && styles.large, { width: width ?? '100%', backgroundColor: c.tile }, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={name}
      aria-disabled={!!off}
      aria-busy={!!busy}
    >
      <View style={{ height: art, alignItems: 'center' }} ref={ref} onLayout={onLayout}>
        {inner > 0 ? <StillArt game={game} w={Math.min(inner, art * 1.8)} h={art} /> : null}
      </View>
      <View style={styles.words}>
        <Text style={[large ? Typography.h1 : Typography.h3, styles.middle, { color: c.text }]}>{t(foldNameKey(game))}</Text>
        <Text style={[large ? Typography.callout : Typography.caption, styles.middle, { color: c.soft }]}>{line}</Text>
      </View>
      {here.length ? (
        <View style={styles.seats}>
          {here.map((p, i) => (
            <View key={p.user_id} style={[styles.face, { backgroundColor: c.tile }, i > 0 && styles.overlap]}>
              <Avatar uri={p.avatar} id={p.user_id} username={p.username} size={SEAT} />
            </View>
          ))}
          {people.length < seats && !off ? <View style={[styles.free, { borderColor: c.soft }]} /> : null}
        </View>
      ) : null}
      <View style={[styles.go, { backgroundColor: off ? c.quiet : c.main }]}>
        {busy ? (
          <ActivityIndicator size="small" color={c.mainInk} />
        ) : (
          <Text style={[Typography.bodyStrong, styles.middle, { color: off ? c.soft : c.mainInk }]}>{label}</Text>
        )}
      </View>
    </Pressable>
  );
}

/** More faces than this are a crowd: the line says how many. */
const MOST = 4;
const SEAT = 32;
const styles = StyleSheet.create({
  card: { borderRadius: Radii.xl, padding: Spacing.md, paddingTop: Spacing.lg, gap: Spacing.md, overflow: 'hidden' },
  large: { maxWidth: 320, padding: Spacing.lg, paddingTop: Spacing.xl },
  pressed: { opacity: 0.92 },
  words: { gap: 2 },
  middle: { textAlign: 'center' },
  seats: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  face: { padding: 2, borderRadius: Radii.pill },
  overlap: { marginLeft: -10 },
  free: { width: SEAT, height: SEAT, borderRadius: SEAT / 2, borderWidth: 1.5, borderStyle: 'dashed', marginLeft: 4 },
  go: { minHeight: Sizes.hitTarget, borderRadius: Radii.lg, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, alignItems: 'center', justifyContent: 'center' },
});
