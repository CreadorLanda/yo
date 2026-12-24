import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { GameArt } from '@/components/play/game-art';
import { DarkTable, GameGlass, useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { getTableCard, type PlayCard } from '@/data/api/play';
import { gameNameKey, readGameId } from '@/data/play-model';
import { withAlpha } from '@/data/theme-model';
import { t } from '@/i18n';

type Props = { tableId: string; game: string; onOpen: () => void };

/**
 * A game table on a story: which game, how many are at it now, and the way
 * in. Read when the story opens, since a table lives for minutes and a story
 * for a day. The story viewer is dark in every theme, and so is this.
 */
export function StoryPlayCard(props: Props) {
  return (
    <DarkTable>
      <Card {...props} />
    </DarkTable>
  );
}

function Card({ tableId, game, onOpen }: Props) {
  const c = useTable();
  const [card, setCard] = useState<PlayCard | null>(null);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    let live = true;
    getTableCard(tableId)
      .then((found) => live && setCard(found))
      .catch(() => live && setGone(true));
    return () => {
      live = false;
    };
  }, [tableId]);

  // The host may have changed game since; the table knows best.
  const now = readGameId(card?.game ?? game);
  // On its cloth, or on the story itself when there is none to draw.
  const { ink, soft } = now ? c.cloth[now] : { ink: c.text, soft: c.soft };
  const title = t(gameNameKey(now ?? ''));
  const closed = gone || card?.can === 'closed';
  const label = closed
    ? t('play.closed')
    : t(
        {
          in: 'play.resume',
          join: 'play.join',
          ask: 'play.ask',
          pending: 'play.asked',
          declined: 'play.declined',
          full: 'play.full',
          friends_only: 'play.friends_only',
          closed: 'play.closed',
        }[card?.can ?? 'join'],
      );
  const usable = !!card && !!now && ['in', 'join', 'ask', 'pending'].includes(card.can);
  return (
    <Pressable
      onPress={onOpen}
      disabled={!usable}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.92 }]}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${now ? label : t('play.update_app')}`}
    >
      {now ? <GameGlass game={now} over="story" /> : <View style={[StyleSheet.absoluteFill, { backgroundColor: c.sheet }]} />}
      <View style={styles.top}>
        <View style={{ flex: 1 }}>
          <Text style={[Typography.h1, { color: ink }]}>{title}</Text>
          <Text style={[Typography.callout, { color: soft }]} numberOfLines={now ? 2 : 4}>
            {!now
              ? t('play.update_app')
              : card && !closed
              ? `${t('play.at_table', { count: card.people.length, max: card.max_people })}, ${t(card.status === 'playing' ? 'play.playing_now' : 'play.waiting_now')}`
              : ' '}
          </Text>
        </View>
        {now ? <GameArt game={now} size={84} /> : null}
      </View>
      {now ? (
        <View style={[styles.go, { backgroundColor: usable ? c.main : withAlpha(ink, 0.16) }]}>
          <Text style={[Typography.bodyStrong, { color: usable ? c.mainInk : ink }]}>{label}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { width: '100%', maxWidth: 320, borderRadius: Radii.xl, padding: Spacing.lg, gap: Spacing.md, overflow: 'hidden' },
  top: { flexDirection: 'row', alignItems: 'center' },
  go: { minHeight: 46, borderRadius: Radii.lg, alignItems: 'center', justifyContent: 'center' },
});
