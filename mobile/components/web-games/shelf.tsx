import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedReaction, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import type { ClothControls } from '@/components/play/cloth';
import { useTable } from '@/components/play/table-theme';
import { CoverPiece } from '@/components/web-games/cover';
import { Text } from '@/components/ui/text';
import { Springs } from '@/constants/motion';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { isTileOut, TILE_GAP, tileLines } from '@/data/play-list';
import { COVER_CUT, type WebGame } from '@/data/web-games/model';
import { openWith } from '@/data/web-games/store';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useZoomFrom } from '@/hooks/use-zoom-from';
import { getLocale } from '@/i18n';

/** What a tile calls its picture, for a game to find its way back to it. */
export const tileSpot = (id: string) => `web-tile:${id}`;

/** Around the words under a picture. */
const WORDS = { top: 10, bottom: 12 };
/** The picture is nearly square, unless that would leave the other games out of sight. */
const PICTURE = { ofWidth: 0.92, ofSpace: 0.3 };

type Layout = { rows: WebGame[][]; w: number; picture: number; words: number; h: number };

/** How the web games lie at the top of the list: covers side by side, all of one size. */
export function shelfOf({ games, width, columns, space, fontScale }: { games: readonly WebGame[]; width: number; columns: number; space: number; fontScale: number }): Layout {
  const across = Math.max(1, Math.min(columns, games.length));
  const w = (width - TILE_GAP * (across - 1)) / across;
  const rows: WebGame[][] = [];
  for (let i = 0; i < games.length; i += across) rows.push(games.slice(i, i + across));
  const picture = Math.round(Math.min(w * PICTURE.ofWidth, Math.max(120, space * PICTURE.ofSpace)));
  const words = Math.ceil((Typography.h3.lineHeight + tileLines(w, fontScale) * Typography.caption.lineHeight) * fontScale) + WORDS.top + WORDS.bottom;
  return { rows, w, picture, words, h: rows.length * (picture + words) + Math.max(0, rows.length - 1) * TILE_GAP };
}

/** The games that open in a page of their own, by their covers. */
export function WebShelf({ ref, shelf, chatId, top, tall, cloth }: {
  /** The first of them. */
  ref?: React.Ref<View>;
  shelf: Layout;
  chatId: string;
  /** Where the shelf begins in the list, and how tall the whole cloth is. */
  top: number;
  tall: number;
  cloth: ClothControls;
}) {
  const height = shelf.picture + shelf.words;
  return (
    <View style={styles.shelf}>
      {shelf.rows.map((row, i) => (
        <View key={row[0].id} style={styles.row}>
          {row.map((game, j) => (
            <CoverTile key={game.id} ref={i + j === 0 ? ref : undefined} game={game} shelf={shelf} chatId={chatId} top={top + i * (height + TILE_GAP)} tall={tall} cloth={cloth} />
          ))}
        </View>
      ))}
    </View>
  );
}

function CoverTile({ ref, game, shelf: { w, picture, words }, chatId, top, tall, cloth }: { ref?: React.Ref<View>; game: WebGame; shelf: Layout; chatId: string; top: number; tall: number; cloth: ClothControls }) {
  const c = useTable();
  const { fontScale } = useWindowDimensions();
  const still = useReduceMotion();
  const door = useZoomFrom(tileSpot(game.id), Radii.xl, { web: true });
  const h = picture + words;
  // The cloth brings the picture out, and it settles as the pieces of the others do.
  const out = useSharedValue(0);
  const pressed = useSharedValue(0);
  const { hem, shown } = cloth;
  useEffect(() => {
    if (!shown) out.set(0);
  }, [shown, out]);
  useAnimatedReaction(
    () => isTileOut({ ay: hem.value.ay, top, h, tall, up: false }),
    (is) => {
      if (is && out.value === 0) out.value = still ? 1 : withSpring(1, Springs.settle);
    },
    [top, h, tall, still],
  );
  const lies = useAnimatedStyle(() => ({ transform: [{ translateY: -22 * (1 - out.value) }, { scale: 1.16 - 0.16 * out.value + 0.03 * pressed.value }] }));
  const line = game.about[getLocale() === 'pt' ? 'pt' : 'en'];
  return (
    <Pressable
      ref={ref}
      onPress={() => {
        openWith(game.id);
        void door.open('/games/web/[id]', { id: game.id, chat: chatId, at: tileSpot(game.id) });
      }}
      onPressIn={() => pressed.set(withSpring(1, Springs.pop))}
      onPressOut={() => pressed.set(withSpring(0, Springs.pop))}
      accessibilityRole="button"
      accessibilityLabel={`${game.name}. ${line}`}
      style={[styles.tile, { width: w, height: h, backgroundColor: c.tile }, Platform.OS === 'web' ? ({ outlineColor: c.text, outlineOffset: -6 } as object) : null]}
    >
      <View ref={door.ref} collapsable={false} style={[styles.window, { height: picture }]}>
        <Animated.View style={lies}>
          <CoverPiece game={game} line={game.line} w={w} h={picture} cut={COVER_CUT} />
        </Animated.View>
      </View>
      <View style={styles.words}>
        <Text style={[Typography.h3, styles.middle, { color: c.text }]} numberOfLines={1}>{game.name}</Text>
        <Text style={[Typography.caption, styles.middle, { color: c.soft }]} numberOfLines={tileLines(w, fontScale)}>{line}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shelf: { gap: TILE_GAP },
  row: { flexDirection: 'row', gap: TILE_GAP },
  tile: { borderRadius: Radii.xl, overflow: 'hidden' },
  window: { overflow: 'hidden' },
  words: { flex: 1, paddingTop: WORDS.top, paddingBottom: WORDS.bottom, paddingHorizontal: Spacing.sm },
  middle: { textAlign: 'center' },
});
