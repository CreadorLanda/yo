import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { GameCard } from '@/components/play/game-card';
import { DarkTable, useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { getTableCard, isWebTable, type PlayCard } from '@/data/api/play';
import { doorKey, GAME_PLAYERS, gameNameKey, readGameId } from '@/data/play-model';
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
      .then((found) => live && (isWebTable(found) ? setGone(true) : setCard(found)))
      .catch(() => live && setGone(true));
    return () => {
      live = false;
    };
  }, [tableId]);

  // The host may have changed game since; the table knows best.
  const now = readGameId(card?.game ?? game);
  const title = t(gameNameKey(now ?? ''));
  if (!now) {
    return (
      <View style={[styles.unknown, { backgroundColor: c.sheet }]}>
        <Text style={[Typography.h1, { color: c.text }]}>{title}</Text>
        <Text style={[Typography.callout, { color: c.soft }]}>{t('play.update_app')}</Text>
      </View>
    );
  }
  const closed = gone || card?.can === 'closed';
  const { max } = GAME_PLAYERS[now];
  const people = closed ? [] : (card?.people ?? []);
  const line =
    card && !closed
      ? `${t('play.at_table', { count: Math.min(people.length, max), max })}, ${t(card.status === 'playing' ? 'play.playing_now' : 'play.waiting_now')}`
      : ' ';
  const label = closed ? t('play.closed') : t(card ? doorKey(card) : 'play.join');
  const usable = !!card && !closed && ['in', 'join', 'ask', 'pending'].includes(card.can);
  return (
    <GameCard
      large
      game={now}
      people={people}
      line={line}
      label={label}
      off={!usable}
      name={[title, line.trim(), label].filter(Boolean).join('. ')}
      onPress={onOpen}
    />
  );
}

const styles = StyleSheet.create({
  unknown: { width: '100%', maxWidth: 320, borderRadius: Radii.xl, padding: Spacing.lg, gap: Spacing.xs },
});
