import Ionicons from '@expo/vector-icons/Ionicons';
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Tile, TileBone, tileHeight } from '@/components/gallery/tile';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Spacing, Typography } from '@/constants/theme';
import type { Item } from '@/data/creations/model';
import { t } from '@/i18n';

const GAP = 12;
/** Two and a little of a third, so that it is seen that there are more. */
export const railTile = (width: number, fontScale: number) => Math.round(Math.min(176, Math.max(132, (width - Spacing.lg) * 0.4)) * Math.min(1.25, Math.max(1, fontScale * 0.9)));

export function SectionTitle({ title, onAll }: { title: string; onAll?: () => void }) {
  const c = useTable();
  return (
    <View style={styles.title}>
      <Text style={[Typography.h2, styles.words, { color: c.text }]} accessibilityRole="header">{title}</Text>
      {onAll ? (
        <Pressable onPress={onAll} hitSlop={12} style={({ pressed }) => pressed && styles.pressed} accessibilityRole="button" accessibilityLabel={t('gallery.see_all_of', { title })}>
          <Ionicons name="arrow-forward" size={22} color={c.soft} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** A row of creations that goes off the edge. */
export function Rail({ items, place, width }: { items: readonly Item[]; place: string; width: number }) {
  const { fontScale } = useWindowDimensions();
  const w = railTile(width, fontScale);
  return (
    <FlatList
      horizontal
      data={items as Item[]}
      keyExtractor={(it) => it.id}
      renderItem={({ item }) => <Tile item={item} w={w} place={place} among={items} />}
      getItemLayout={(_, index) => ({ length: w + GAP, offset: Spacing.lg + (w + GAP) * index, index })}
      style={{ height: tileHeight(w, fontScale) }}
      ItemSeparatorComponent={Between}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      initialNumToRender={4}
      maxToRenderPerBatch={3}
      windowSize={5}
    />
  );
}

const Between = () => <View style={{ width: GAP }} />;

export function RailBones({ width }: { width: number }) {
  const { fontScale } = useWindowDimensions();
  const w = railTile(width, fontScale);
  return <View style={[styles.row, styles.bones]}>{[0, 1, 2].map((i) => <TileBone key={i} w={w} />)}</View>;
}

const styles = StyleSheet.create({
  title: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg },
  words: { flex: 1 },
  row: { paddingHorizontal: Spacing.lg },
  bones: { flexDirection: 'row', gap: GAP, overflow: 'hidden' },
  pressed: { opacity: 0.6 },
});
