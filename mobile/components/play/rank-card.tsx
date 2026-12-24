import { Pressable, StyleSheet, View } from 'react-native';

import { plural } from '@/components/play/bits';
import { GameMark } from '@/components/play/game-art';
import { Text } from '@/components/ui/text';
import { PlayColors, Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { tune } from '@/data/color-math';
import { gameNameKey, readGameId } from '@/data/play-model';
import { levelKey, type RankShare } from '@/data/play-ranking';
import { withAlpha } from '@/data/theme-model';
import { t } from '@/i18n';

/**
 * Someone's place in a game, on a story: paper in every theme, like the cards of
 * the games, in the colour its author chose. `label` is what a tap does; with no
 * `onPress` the button is only drawn, for the author to see the card whole.
 */
export function RankCard({ rank, color, label, busy, onPress }: { rank: RankShare; color: string; label?: string; busy?: boolean; onPress?: () => void }) {
  const game = readGameId(rank.game);
  const tint = tune(color, [PlayColors.paper], 4.5);
  const { big, under } = saying(rank);
  const facts = [
    rank.look === 'points' ? null : plural('play.rank_points', rank.points),
    plural('play.rank_record', rank.won, { played: rank.played }),
  ].filter(Boolean);
  const name = t(gameNameKey(rank.game));
  return (
    <View style={styles.card}>
      <View accessible accessibilityLabel={[name, big, under, ...facts].join('. ')} style={styles.told}>
        <View style={styles.game}>
          {game ? <GameMark game={game} size={34} /> : null}
          <Text style={styles.gameName} numberOfLines={1}>{name}</Text>
        </View>
        <Text style={[styles.big, { color: tint }]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}>{big}</Text>
        <Text style={styles.under}>{under}</Text>
        <Text style={styles.facts}>{facts.join(' · ')}</Text>
      </View>
      {label && onPress ? (
        <Pressable
          onPress={onPress}
          disabled={busy}
          style={({ pressed }) => [styles.go, { backgroundColor: tint }, (pressed || busy) && styles.pressed]}
          accessibilityRole="button"
          aria-busy={!!busy}
        >
          <Text style={styles.goText} numberOfLines={1}>{label}</Text>
        </Pressable>
      ) : label ? (
        <View style={[styles.go, { backgroundColor: tint }]} importantForAccessibility="no-hide-descendants" aria-hidden>
          <Text style={styles.goText} numberOfLines={1}>{label}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** The large thing and what it is. */
function saying(r: RankShare): { big: string; under: string } {
  if (r.look === 'points') return { big: String(r.points), under: `${t('play.rank_points_word')} · ${t(levelKey(r.points))}` };
  if (r.look === 'streak') return { big: String(r.streak), under: t('play.rank_streak') };
  return { big: t('play.rank_place', { n: r.place }), under: t(`play.rank_among_${r.scope}`) };
}

const styles = StyleSheet.create({
  card: { width: '100%', maxWidth: 300, borderRadius: Radii.xl, padding: Spacing.lg, gap: Spacing.lg, backgroundColor: PlayColors.paper },
  told: { alignItems: 'center' },
  game: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  gameName: { ...Typography.h3, color: PlayColors.ink, flexShrink: 1 },
  big: { fontSize: 76, lineHeight: 88, fontWeight: '800', letterSpacing: -2, marginTop: Spacing.sm },
  under: { ...Typography.bodyStrong, color: PlayColors.ink, textAlign: 'center' },
  facts: { ...Typography.caption, color: withAlpha(PlayColors.ink, 0.7), textAlign: 'center', marginTop: Spacing.xs },
  go: { minHeight: Sizes.hitTarget, borderRadius: Radii.lg, paddingHorizontal: Spacing.lg, alignItems: 'center', justifyContent: 'center' },
  goText: { ...Typography.bodyStrong, color: PlayColors.paper },
  pressed: { opacity: 0.8 },
});
