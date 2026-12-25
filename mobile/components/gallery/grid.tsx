import type { ReactElement, ReactNode } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';

import { Scene, SCENE } from '@/components/gallery/scene';
import { Tile, TileBone, useOpenCreation } from '@/components/gallery/tile';
import { useTable } from '@/components/play/table-theme';
import { DRAG_AWAY } from '@/components/ui/keyboard-away';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { said, type Item } from '@/data/creations/model';
import { SHARES_UNTIL } from '@/data/play-list';
import { getLocale, t } from '@/i18n';

/** On a wide screen the gallery keeps to the middle. */
export const GALLERY_MOST = 1120;
const GAP = 14;
const ROW_GAP = 22;

/** How many tiles lie side by side, and how wide each is. With large letters there is one, with its words beside its picture. */
export function gridOf(width: number, fontScale: number): { columns: number; w: number; across: boolean } {
  const inner = Math.min(width, GALLERY_MOST) - Spacing.lg * 2;
  if (fontScale > SHARES_UNTIL) return { columns: 1, w: inner, across: true };
  const columns = inner < 540 ? 2 : inner < 820 ? 3 : inner < 1000 ? 4 : 5;
  return { columns, w: (inner - GAP * (columns - 1)) / columns, across: false };
}

/** A creation across the whole row: what a tile is when the letters are large, and what a search finds at any size. */
export function Row({ item, place, among, picture = 84, children }: { item: Item; place: string; among: readonly Item[]; picture?: number; children?: ReactNode }) {
  const c = useTable();
  const { ref, open } = useOpenCreation(item, place, among);
  const about = said(item.about, getLocale());
  return (
    <Pressable
      onPress={open}
      style={({ pressed }) => [styles.across, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={t('gallery.tile', { name: item.name, kind: t(`gallery.kind_${item.kind}`), by: item.by.name, about })}
    >
      <View ref={ref} collapsable={false} style={styles.small}>
        <Scene item={item} w={picture} h={picture * SCENE} />
      </View>
      <View style={styles.words}>
        <Text style={[Typography.bodyStrong, { color: c.text }]} numberOfLines={2}>{item.name}</Text>
        <Text style={[Typography.caption, { color: c.soft }]} numberOfLines={2}>{about}</Text>
        <Text style={[Typography.caption, { color: c.soft }]} numberOfLines={1}>{`${t(`gallery.kind_${item.kind}`)} · ${item.by.name}`}</Text>
        {children}
      </View>
    </Pressable>
  );
}

/** Creations side by side, as many as there are: only the ones near the glass are drawn. */
export function Grid({ items, place, width, state, onMore, header, empty, style, refreshControl }: {
  items: readonly Item[];
  place: string;
  width: number;
  state: 'loading' | 'ready' | 'more' | 'away';
  onMore?: () => void;
  header?: ReactElement;
  empty: ReactElement;
  style?: StyleProp<ViewStyle>;
  refreshControl?: ReactElement<import('react-native').RefreshControlProps>;
}) {
  const { fontScale, height } = useWindowDimensions();
  const c = useTable();
  const { columns, w, across } = gridOf(width, fontScale);
  const rows: Item[][] = [];
  for (let i = 0; i < items.length; i += columns) rows.push(items.slice(i, i + columns));
  const bones = state === 'loading' && !items.length;
  return (
    <FlatList
      data={rows}
      keyExtractor={(row) => row[0].id}
      renderItem={({ item: row }) => (
        <View style={styles.row}>
          {row.map((it) => (across ? <Row key={it.id} item={it} place={place} among={items} picture={104} /> : <Tile key={it.id} item={it} w={w} place={place} among={items} />))}
        </View>
      )}
      ListHeaderComponent={header}
      ListEmptyComponent={
        bones ? (
          <View style={styles.bones}>
            {Array.from({ length: Math.ceil(height / (w * SCENE)) + 1 }, (_, r) => (
              <View key={r} style={styles.row}>{Array.from({ length: columns }, (__, i) => <TileBone key={i} w={across ? w / 2 : w} />)}</View>
            ))}
          </View>
        ) : (
          empty
        )
      }
      ListFooterComponent={state === 'more' ? <ActivityIndicator color={c.soft} style={styles.more} /> : <View style={styles.end} />}
      ItemSeparatorComponent={Between}
      onEndReached={onMore}
      onEndReachedThreshold={1.2}
      windowSize={7}
      initialNumToRender={5}
      maxToRenderPerBatch={4}
      removeClippedSubviews={false}
      keyboardDismissMode={DRAG_AWAY}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.list, style]}
      refreshControl={refreshControl}
    />
  );
}

const Between = () => <View style={{ height: ROW_GAP }} />;

const styles = StyleSheet.create({
  list: { width: '100%', maxWidth: GALLERY_MOST, alignSelf: 'center', paddingBottom: Spacing.xxxl },
  row: { flexDirection: 'row', gap: GAP, paddingHorizontal: Spacing.lg },
  bones: { gap: ROW_GAP },
  across: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  small: { borderRadius: Radii.lg, overflow: 'hidden' },
  words: { flex: 1, gap: 2 },
  pressed: { opacity: 0.75 },
  more: { paddingVertical: Spacing.xl },
  end: { height: Spacing.xl },
});
