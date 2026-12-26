import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { useTable, useTableStyles } from '@/components/play/table-theme';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { TableColors } from '@/data/play-theme';

export interface Seat {
  id: string;
  name: string;
  avatar?: string | null;
  score: number;
  /** Left the match. */
  gone: boolean;
  /** Their microphone is on, and whether they are speaking now. */
  mic?: 'on' | 'talks';
}

/** Who is playing, with their totals: the same tiles as at our other tables, and the same edge on whoever's turn it is. */
export function Seats({ seats, turnId }: { seats: Seat[]; turnId: string | null }) {
  const styles = useTableStyles(make);
  const c = useTable();
  // More than three on a phone leave no room for a name, and the turn is said by name below.
  const named = seats.length <= 3;
  return (
    <View style={styles.row}>
      {seats.map((s) => (
        <View
          key={s.id}
          style={[styles.seat, named ? styles.wide : styles.tall, s.id === turnId && styles.on, s.gone && styles.gone]}
          accessible
          accessibilityLabel={`${s.name}: ${s.score}`}
        >
          <View>
            <Avatar uri={s.avatar} id={s.id} username={s.name} size={named ? 32 : 26} />
            {s.mic ? (
              <View style={[styles.mic, s.mic === 'talks' && styles.talks]}>
                <Ionicons name="mic" size={10} color={s.mic === 'talks' ? c.goldInk : c.onInk} />
              </View>
            ) : null}
          </View>
          <View style={named ? styles.words : styles.centred}>
            {named ? (
              <Text style={styles.name} numberOfLines={1}>
                {s.name}
              </Text>
            ) : null}
            <Text style={styles.score} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              {s.score}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const make = (c: TableColors) => StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.sm },
  seat: { flex: 1, alignItems: 'center', borderRadius: Radii.lg, borderWidth: 2, borderColor: 'transparent', backgroundColor: c.pane },
  wide: { flexDirection: 'row', gap: Spacing.sm, paddingHorizontal: Spacing.sm, paddingVertical: 6 },
  tall: { paddingVertical: 4 },
  on: { borderColor: c.on },
  gone: { opacity: 0.45 },
  mic: { position: 'absolute', right: -5, bottom: -4, width: 17, height: 17, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: c.on },
  talks: { backgroundColor: c.gold },
  words: { flex: 1 },
  centred: { alignItems: 'center' },
  name: { ...Typography.micro, color: c.soft },
  score: { ...Typography.bodyStrong, lineHeight: 20, color: c.text, fontVariant: ['tabular-nums'] },
});
