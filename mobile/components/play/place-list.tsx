import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTableStyles } from '@/components/play/table-theme';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { PlayPerson } from '@/data/api/play';
import type { TableColors } from '@/data/play-theme';
import { t } from '@/i18n';

/** Everyone in the order a game left them, under its result. `icon` takes the place of the words of `mark`. */
export function PlaceList({ list }: { list: readonly { person: PlayPerson; name: string; mark: string; icon?: ReactNode; mine: boolean }[] }) {
  const styles = useTableStyles(make);
  if (!list.length) return null;
  return (
    <View style={styles.order} accessibilityLabel={t('play.standings')}>
      {list.map(({ person, name, mark, icon, mine }) => (
        <View key={person.user_id} accessible accessibilityLabel={`${mark}: ${name}`} style={[styles.one, mine && styles.mine]}>
          {icon ?? <Text style={styles.mark}>{mark}</Text>}
          <Avatar uri={person.avatar} id={person.user_id} username={person.username} size={22} />
          <Text style={styles.name} numberOfLines={1}>{name}</Text>
        </View>
      ))}
    </View>
  );
}

const make = (c: TableColors) => StyleSheet.create({
  order: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  one: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 5, paddingLeft: 9, paddingRight: 11, borderRadius: Radii.pill, borderWidth: 1.5, borderColor: 'transparent', backgroundColor: c.quiet },
  mine: { borderColor: c.focus },
  mark: { ...Typography.label, color: c.text, fontVariant: ['tabular-nums'] },
  name: { ...Typography.label, color: c.text, maxWidth: 110 },
});
