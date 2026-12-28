import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { PlaceList } from '@/components/play/place-list';
import { useTable, useTableStyles } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { IrritesView, LudoView, PlayTable } from '@/data/api/play';
import { firstName } from '@/data/play-model';
import { whoIs } from '@/data/play-people';
import type { TableColors } from '@/data/play-theme';
import { t } from '@/i18n';

/** How a game of Ludo ended, or one of Não te irrites: who came in first, and everyone after them in their order. */
export function LudoResult({ table, me, children }: { table: PlayTable; me: string; children?: ReactNode }) {
  const styles = useTableStyles(make);
  const c = useTable();
  const view = table.match?.view as LudoView | IrritesView | undefined;
  if (!view) return null;
  const order = view.standings ?? [];
  const nameOf = (id: string) => (id === me ? t('play.you') : firstName(whoIs(id, table.people)) || t('play.someone'));
  const place = (id: string) => t('play.place_n', { n: order.indexOf(id) + 1 });
  const seat = view.seats.find((s) => s.user_id === me);
  const winner = order[0];
  const won = winner === me;
  const title = won ? t('play.you_won') : seat?.gone ? t('play.late_out') : seat ? t('play.out_you', { place: place(me) }) : t('play.winner_is', { name: nameOf(winner) });
  const line = table.match?.reason === 'left' ? t('play.burro_left') : won || !seat ? '' : t('play.winner_is', { name: nameOf(winner) });
  return (
    <Animated.View entering={FadeInDown.duration(220)} style={styles.result}>
      <View style={styles.head}>
        {won ? <Ionicons name="trophy" size={30} color={c.win} /> : null}
        <View style={styles.words}>
          <Text style={styles.title} accessibilityRole="header">{title}</Text>
          {line ? <Text style={styles.line}>{line}</Text> : null}
        </View>
        {children}
      </View>
      <PlaceList
        list={order.map((id) => ({
          person: whoIs(id, table.people), name: nameOf(id), mine: id === me,
          mark: view.seats.find((s) => s.user_id === id)?.gone ? t('play.gone') : place(id),
        }))}
      />
    </Animated.View>
  );
}

const make = (c: TableColors) => StyleSheet.create({
  result: { padding: Spacing.lg, gap: Spacing.md, borderRadius: Radii.xl, backgroundColor: c.pane },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  words: { flex: 1 },
  title: { ...Typography.h2, color: c.text },
  line: { ...Typography.callout, color: c.soft },
});
