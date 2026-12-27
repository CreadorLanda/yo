import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedReaction, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { router, type Href } from 'expo-router';

import { GalleryDoorScene } from '@/components/gallery/door-scene';
import type { ClothControls } from '@/components/play/cloth';
import { useTable } from '@/components/play/table-theme';
import { tableLine } from '@/components/web-games/card';
import { Avatar } from '@/components/ui/avatar';
import { CoverPiece } from '@/components/web-games/cover';
import { Text } from '@/components/ui/text';
import { Springs } from '@/constants/motion';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useCurrentUser } from '@/data/auth-store';
import { useChatWebTables } from '@/data/play-chat';
import { isTileOut, TILE_GAP, tileLines } from '@/data/play-list';
import { COVER_CUT, type WebGame } from '@/data/web-games/model';
import { openWith } from '@/data/web-games/store';
import { buildToOpen } from '@/data/web-games/table-game';
import { openTableOf } from '@/data/web-games/table-look';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useZoomFrom } from '@/hooks/use-zoom-from';
import { getLocale, t } from '@/i18n';

/** What a tile calls its picture, for a game to find its way back to it. */
export const tileSpot = (id: string) => `web-tile:${id}`;

/** Around the words under a picture. */
const WORDS = { top: 10, bottom: 12 };
/** The picture is nearly square, unless that would leave the other games out of sight. */
const PICTURE = { ofWidth: 0.92, ofSpace: 0.3 };

/** How wide a letter of a line is, on average, for its size. */
const LETTER = 0.54;

/** The way to the games there are more of, after the last one. */
const DOOR = 'door' as const;
type Laid = WebGame | typeof DOOR;
type Layout = { rows: Laid[][]; w: number; picture: number; lines: number; words: number; h: number };

/** More of them than this and the games of the house would be out of sight. */
const MOST = 6;

/** What a game is, in the language of the app. */
export const aboutOf = (game: WebGame) => game.about[getLocale() === 'pt' ? 'pt' : 'en'];

/** How the web games lie at the top of the list: covers side by side, all of one size. */
export function shelfOf({ games, door = false, width, columns, space, fontScale }: { games: readonly WebGame[]; door?: boolean; width: number; columns: number; space: number; fontScale: number }): Layout {
  const all: Laid[] = [...games.slice(0, MOST), ...(door ? [DOOR] : [])];
  const across = Math.max(1, Math.min(columns, all.length));
  const w = (width - TILE_GAP * (across - 1)) / across;
  const rows: Laid[][] = [];
  for (let i = 0; i < all.length; i += across) rows.push(all.slice(i, i + across));
  const picture = Math.round(Math.min(w * PICTURE.ofWidth, Math.max(120, space * PICTURE.ofSpace)));
  // What a game is does not end in dots: it takes a second line where one is not enough.
  const long = Math.max(0, ...games.map((g) => aboutOf(g).length)) * LETTER * Typography.caption.fontSize * fontScale;
  const lines = long > w - 2 * Spacing.sm ? 2 : tileLines(w, fontScale);
  const words = Math.ceil((Typography.h3.lineHeight + lines * Typography.caption.lineHeight) * fontScale) + WORDS.top + WORDS.bottom;
  return { rows, w, picture, lines, words, h: rows.length * (picture + words) + Math.max(0, rows.length - 1) * TILE_GAP };
}

/** The games that open in a page of their own, by their covers. */
export function WebShelf({ ref, shelf, chatId, top, tall, up = false, cloth, onPick }: {
  /** The first of them. */
  ref?: React.Ref<View>;
  shelf: Layout;
  chatId: string;
  /** Where the shelf begins in the list, and how tall the whole cloth is. */
  top: number;
  tall: number;
  /** The cloth comes from below. */
  up?: boolean;
  cloth: ClothControls;
  /** What a tap does, where a game is not opened over the page. */
  onPick?: (game: WebGame) => void;
}) {
  const height = shelf.picture + shelf.words;
  return (
    <View style={styles.shelf}>
      {shelf.rows.map((row, i) => (
        <View key={i} style={styles.row}>
          {row.map((game, j) =>
            game === DOOR ? (
              <DoorTile key={DOOR} shelf={shelf} />
            ) : (
              <CoverTile key={game.id} ref={i + j === 0 ? ref : undefined} game={game} shelf={shelf} chatId={chatId} top={top + i * (height + TILE_GAP)} tall={tall} up={up} cloth={cloth} onPick={onPick} />
            ),
          )}
        </View>
      ))}
    </View>
  );
}

function CoverTile({ ref, game, shelf: { w, picture, lines, words }, chatId, top, tall, up, cloth, onPick }: { ref?: React.Ref<View>; game: WebGame; shelf: Layout; chatId: string; top: number; tall: number; up: boolean; cloth: ClothControls; onPick?: (game: WebGame) => void }) {
  const c = useTable();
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
    () => isTileOut({ ay: hem.value.ay, top, h, tall, up }),
    (is) => {
      if (is && out.value === 0) out.value = still ? 1 : withSpring(1, Springs.settle);
    },
    [top, h, tall, up, still],
  );
  const lies = useAnimatedStyle(() => ({ transform: [{ translateY: -22 * (1 - out.value) }, { scale: 1.16 - 0.16 * out.value + 0.03 * pressed.value }] }));
  const me = useCurrentUser()?.id;
  // Somebody waits at it already: a tap goes to them.
  const table = openTableOf(useChatWebTables(chatId), game.id, buildToOpen(game));
  const line = table ? tableLine(table, me) : aboutOf(game);
  const lead = table?.people.find((p) => p.user_id !== me);
  return (
    <Pressable
      ref={ref}
      onPress={() => {
        if (onPick) {
          onPick(game);
          return;
        }
        openWith(game.id);
        void door.open('/games/web/[id]', { id: game.id, chat: chatId, at: tileSpot(game.id), ...(table ? { table: table.id } : {}) });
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
        {lead ? (
          <View style={[styles.lead, { backgroundColor: c.tile }]}>
            <Avatar uri={lead.avatar} id={lead.user_id} username={lead.username} size={28} />
          </View>
        ) : null}
      </View>
      <View style={styles.words}>
        <Text style={[Typography.h3, styles.middle, { color: c.text }]} numberOfLines={1}>{game.name}</Text>
        <Text style={[Typography.caption, styles.middle, { color: c.soft }]} numberOfLines={lines}>{line}</Text>
      </View>
    </Pressable>
  );
}

/** Where the rest of them are: the gallery, open at its games. */
function DoorTile({ shelf: { w, picture, lines, words } }: { shelf: Layout }) {
  const c = useTable();
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/gallery', params: { kind: 'game' } } as Href)}
      accessibilityRole="button"
      accessibilityLabel={`${t('webgames.more')}. ${t('webgames.more_line')}`}
      style={({ pressed }) => [styles.tile, { width: w, height: picture + words, backgroundColor: c.tile }, pressed && styles.pressed]}
    >
      <GalleryDoorScene kind="game" w={w} h={picture} />
      <View style={styles.words}>
        <Text style={[Typography.h3, styles.middle, { color: c.text }]} numberOfLines={1}>{t('webgames.more')}</Text>
        <Text style={[Typography.caption, styles.middle, { color: c.soft }]} numberOfLines={lines}>{t('webgames.more_line')}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shelf: { gap: TILE_GAP },
  row: { flexDirection: 'row', gap: TILE_GAP },
  tile: { borderRadius: Radii.xl, overflow: 'hidden' },
  window: { overflow: 'hidden' },
  lead: { position: 'absolute', left: Spacing.sm, bottom: Spacing.sm, borderRadius: Radii.pill, padding: 2 },
  words: { flex: 1, paddingTop: WORDS.top, paddingBottom: WORDS.bottom, paddingHorizontal: Spacing.sm },
  middle: { textAlign: 'center' },
  pressed: { opacity: 0.8 },
});
