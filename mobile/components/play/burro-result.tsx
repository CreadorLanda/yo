import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';

import { Donkey } from '@/components/play/french-card';
import { useTable, useTableStyles } from '@/components/play/table-theme';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { BurroView, PlayTable } from '@/data/api/play';
import { firstName } from '@/data/play-model';
import { whoIs } from '@/data/play-people';
import type { TableColors } from '@/data/play-theme';
import { t } from '@/i18n';

/**
 * How a game of Burro ended: who is left with the cards, and everyone in the
 * order they got rid of theirs. It can also end with nobody left as the Burro.
 */
export function BurroResult({ table, me, children }: { table: PlayTable; me: string; children?: ReactNode }) {
  const styles = useTableStyles(make);
  const c = useTable();
  const view = table.match?.view as BurroView | undefined;
  if (!view) return null;
  const nameOf = (id: string) => (id === me ? t('play.you') : firstName(whoIs(id, table.people)) || t('play.someone'));
  const seat = view.seats.find((s) => s.user_id === me);
  const place = (n: number) => t('play.place_n', { n });
  const none = !view.burro;
  const stuck = view.phase === 'stuck';
  const title = stuck
    ? t('play.burro_stuck', { suit: view.suit ? t(`play.suit_${view.suit}`) : '' })
    : view.burro === me
      ? t('play.burro_you')
      : seat?.place === 1
        ? t('play.you_won')
        : seat?.place
          ? t('play.out_you', { place: place(seat.place) })
          : seat?.gone
            ? t('play.late_out')
            : none
            ? t('play.burro_left')
            : t('play.burro_is', { name: nameOf(view.burro!) });
  const line = none ? t('play.burro_none') : view.burro === me || !seat ? '' : t('play.burro_is', { name: nameOf(view.burro!) });
  // Without an end there are only those who went out, in their order.
  const order = view.standings?.length ? view.standings : view.seats.filter((s) => s.place).sort((a, b) => a.place - b.place).map((s) => s.user_id);
  return (
    <Animated.View entering={FadeInDown.duration(220)} style={styles.result}>
      <View style={styles.head}>
        {none ? null : seat?.place === 1 ? (
          <Ionicons name="trophy" size={30} color={c.win} />
        ) : (
          <Animated.View entering={ZoomIn.delay(160).duration(260)}>
            <Donkey size={52} />
          </Animated.View>
        )}
        <View style={styles.words}>
          <Text style={styles.title} accessibilityRole="header">{title}</Text>
          {line ? <Text style={styles.line}>{line}</Text> : null}
        </View>
        {children}
      </View>
      {order.length ? (
        <View style={styles.order} accessibilityLabel={t('play.standings')}>
          {order.map((id, i) => {
            const person = whoIs(id, table.people);
            const s = view.seats.find((x) => x.user_id === id);
            const burro = id === view.burro;
            const mark = s?.place ? place(s.place) : burro ? t('play.game_burro') : s?.gone ? t('play.gone') : place(i + 1);
            const name = nameOf(id);
            return (
              <View key={id} accessible accessibilityLabel={`${mark}: ${name}`} style={[styles.one, id === me && styles.mine]}>
                {burro ? <Donkey size={20} /> : <Text style={styles.mark}>{mark}</Text>}
                <Avatar uri={person.avatar} id={id} username={person.username} size={22} />
                <Text style={styles.name} numberOfLines={1}>{name}</Text>
              </View>
            );
          })}
        </View>
      ) : null}
    </Animated.View>
  );
}

const make = (c: TableColors) => StyleSheet.create({
  result: { padding: Spacing.lg, gap: Spacing.md, borderRadius: Radii.xl, backgroundColor: c.pane },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  words: { flex: 1 },
  title: { ...Typography.h2, color: c.text },
  line: { ...Typography.callout, color: c.soft },
  order: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  one: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 5, paddingLeft: 9, paddingRight: 11, borderRadius: Radii.pill, borderWidth: 1.5, borderColor: 'transparent', backgroundColor: c.quiet },
  mine: { borderColor: c.focus },
  mark: { ...Typography.label, color: c.text, fontVariant: ['tabular-nums'] },
  name: { ...Typography.label, color: c.text, maxWidth: 110 },
});
