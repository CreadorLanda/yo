import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { useTable, useTableStyles } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { PlayTable, SuecaView } from '@/data/api/play';
import { firstName } from '@/data/play-model';
import { whoIs } from '@/data/play-people';
import { suecaSides } from '@/data/play-sueca';
import type { TableColors } from '@/data/play-theme';
import { t } from '@/i18n';

/** How a match of Sueca ended: which pair won, by how much, and what each hand gave. */
export function SuecaResult({ table, me, children }: { table: PlayTable; me: string; children?: ReactNode }) {
  const styles = useTableStyles(make);
  const c = useTable();
  const view = table.match?.view as SuecaView | undefined;
  if (!view) return null;
  const { seated, mine, pairs, partner } = suecaSides(view, me);
  const theirs = mine === 0 ? 1 : 0;
  const won = view.games[mine] > view.games[theirs];
  const nameOf = (id?: string) => (id ? firstName(whoIs(id, table.people)) : '');
  const names = (pair: 0 | 1) => pairs[pair].map(nameOf).filter(Boolean).join(' + ');
  const winners = won ? mine : theirs;
  const score = `${view.games[winners]}–${view.games[winners === 0 ? 1 : 0]}`;
  const title = !seated ? t('play.match_won_by', { names: names(winners) }) : won ? t('play.you_won') : t('play.you_lost');
  const line = !seated ? score : won ? (nameOf(partner) ? t('play.match_won_with', { name: nameOf(partner), score }) : score) : t('play.match_lost_to', { names: names(theirs), score });
  return (
    <Animated.View entering={FadeInDown.duration(220)} style={styles.result}>
      <View style={styles.head}>
        {seated && won ? <Ionicons name="trophy" size={30} color={c.win} /> : null}
        <View style={styles.words}>
          <Text style={styles.title} accessibilityRole="header">{title}</Text>
          <Text style={styles.line}>{line}</Text>
        </View>
        {children}
      </View>
      <View style={styles.hands} accessibilityLabel={t('play.hands_played')}>
        {view.played.map((hand, i) => {
          const ours = hand.pair === mine;
          return (
            <View
              key={i}
              accessible
              accessibilityLabel={`${hand.points[mine]}, ${hand.points[theirs]}. ${hand.pair === -1 ? t('play.hand_tie') : !seated ? t('play.match_won_by', { names: names(hand.pair) }) : t(ours ? 'play.hand_won' : 'play.hand_lost')}`}
              style={[styles.hand, ours && styles.ours]}
            >
              <Text style={styles.points}>{hand.points[mine]}–{hand.points[theirs]}</Text>
              {hand.games > 1 ? <Text style={styles.games}>×{hand.games}</Text> : null}
            </View>
          );
        })}
      </View>
    </Animated.View>
  );
}

const make = (c: TableColors) => StyleSheet.create({
  result: { padding: Spacing.lg, gap: Spacing.md, borderRadius: Radii.xl, backgroundColor: c.pane },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  words: { flex: 1 },
  title: { ...Typography.h2, color: c.text },
  line: { ...Typography.callout, color: c.soft },
  hands: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  hand: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, paddingHorizontal: 10, borderRadius: Radii.pill, borderWidth: 1.5, borderColor: 'transparent', backgroundColor: c.quiet },
  ours: { borderColor: c.gold },
  points: { ...Typography.label, color: c.text, fontVariant: ['tabular-nums'] },
  games: { ...Typography.micro, color: c.soft, fontWeight: '700' },
});
