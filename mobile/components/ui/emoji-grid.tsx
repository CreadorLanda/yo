import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { DRAG_AWAY } from '@/components/ui/keyboard-away';
import { FlatList } from '@/components/ui/sheet';
import { Spacing } from '@/constants/theme';
import { searchEmojiCatalogue } from '@/data/reactions';

/** Room for one emoji, a finger wide. */
const CELL = 52;

/**
 * Every emoji there is that answers to `query`, for the width of a sheet with
 * its sides at `Spacing.lg`. There are thousands: drawn all at once they kept a
 * sheet from opening for seconds, so only the rows near the screen are.
 */
export function EmojiGrid({ query, children }: { query: string; children: (emoji: string) => ReactNode }) {
  const { width } = useWindowDimensions();
  const inner = width - 2 * Spacing.lg;
  const columns = Math.max(1, Math.floor(inner / CELL));
  const found = useMemo(() => searchEmojiCatalogue(query), [query]);
  return (
    <FlatList
      // A list cannot change how many it has to a row.
      key={columns}
      data={found}
      keyExtractor={(item) => item.emoji}
      numColumns={columns}
      getItemLayout={(_, row) => ({ length: CELL, offset: CELL * row, index: row })}
      initialNumToRender={6}
      maxToRenderPerBatch={8}
      windowSize={5}
      keyboardDismissMode={DRAG_AWAY}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.end}
      renderItem={({ item }) => <View style={[styles.cell, { width: inner / columns }]}>{children(item.emoji)}</View>}
    />
  );
}

const styles = StyleSheet.create({
  cell: { height: CELL, alignItems: 'center', justifyContent: 'center' },
  end: { paddingBottom: Spacing.xl },
});
