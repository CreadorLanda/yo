import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useRef } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';

import { Band } from '@/components/play/band';
import { goTo, plural } from '@/components/play/bits';
import type { ClothControls } from '@/components/play/cloth';
import { Drawing, useDrawingId } from '@/components/play/drawing';
import { pose, type Placed } from '@/components/play/drawings/pose';
import { lying, placeOf, useSlipLetters } from '@/components/play/game-art';
import { ART_BESIDE, artHeight, tileStyles, TileWords } from '@/components/play/game-tile';
import { useTable } from '@/components/play/table-theme';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { shelfOf, WebShelf } from '@/components/web-games/shelf';
import { Spacing, Typography } from '@/constants/theme';
import { smooth, spring, SPRINGS } from '@/data/cloth-shape';
import { columnsFor, FOLD_PLAYERS, foldLineKey, foldNameKey, isTileOut, LOW, TILE_EDGE, TILE_GAP, tileLines, tilesFor, type Fold } from '@/data/play-list';
import { firstName } from '@/data/play-model';
import type { GameKind } from '@/data/play-theme';
import { withAlpha } from '@/data/theme-model';
import type { WebGame } from '@/data/web-games/model';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { t } from '@/i18n';

/** On a tablet or a computer the cloth covers everything, and what is on it stays this wide. */
const MOST = 640;
/** The strip that closes the list, without the phone's own margins. */
const STRIP = { tight: 44, roomy: 58 };

type Props = {
  folds: Fold[];
  /** The area the cloth covers. */
  w: number;
  h: number;
  /** In a chat it comes down from the header; in a call or a live, up from the button. */
  place: 'chat' | 'call' | 'live';
  safeTop: number;
  safeBottom: number;
  /** The one being opened. */
  busy: GameKind | null;
  onPick: (id: GameKind) => void;
  /** The games with a page of their own, at the top, and the chat they are opened from. */
  web?: { games: readonly WebGame[]; chatId: string; /** There is a gallery to go to for more. */ door?: boolean; onPick?: (game: WebGame) => void };
  cloth: ClothControls;
};

/**
 * The games on the theme's own ground, one plain tile each: its pieces, its
 * name and one line. A game where someone already waits says so, and a tap
 * sits you down. The cloth that brought them is the strip that closes them.
 */
export function GamesList({ folds, w, h, place, safeTop, safeBottom, busy, onPick, web, cloth }: Props) {
  const { fontScale } = useWindowDimensions();
  const c = useTable();
  const up = place !== 'chat';
  const low = h - (up ? safeTop + safeBottom : safeBottom) < LOW;
  const strip = low ? STRIP.tight : STRIP.roomy;
  // What is left of the strip under the thumb is the phone's own margin.
  const margin = up ? safeTop : Math.max(safeBottom, low ? 4 : 8);
  const space = h - strip - margin - (up ? safeBottom : 0);
  const inner = Math.min(w, MOST);
  const shelf = useMemo(
    () => (web?.games.length || web?.door ? shelfOf({ games: web.games, door: web.door, width: inner - TILE_EDGE * 2, columns: columnsFor(inner, fontScale), space, fontScale }) : null),
    [web?.games, web?.door, inner, space, fontScale],
  );
  const above = shelf ? shelf.h + TILE_GAP : 0;
  const { rows, height, across, scrolls } = useMemo(
    () => tilesFor({ space: space - above, width: inner, ids: folds.map((f) => f.id), fontScale }),
    [space, above, inner, folds, fontScale],
  );

  // Someone who came by keyboard or by ear goes on from the first game.
  const first = useRef<View>(null);
  const { open, progress } = cloth;
  useEffect(() => {
    if (open) goTo(first.current);
  }, [open]);

  const words = useAnimatedStyle(() => ({ opacity: smooth(up ? (progress.value - 0.7) * 5 : (progress.value - 0.8) * 6) }));
  const close = (
    <GestureDetector key="strip" gesture={cloth.strip}>
      <Pressable
        onPress={() => cloth.press(false)}
        accessibilityRole="button"
        accessibilityLabel={t('play.close_games')}
        style={[{ height: strip + margin }, up ? { paddingTop: margin } : { paddingBottom: margin }, ring(c.mainInk)]}
      >
        <Band color={withAlpha(c.mainInk, 0.55)} style={[styles.band, up ? { bottom: 5 } : { top: 5 }]} />
        <Animated.View style={[styles.close, up ? { paddingBottom: 10 } : { paddingTop: 10 }, words]}>
          <Ionicons name={up ? 'chevron-down' : 'chevron-up'} size={20} color={c.mainInk} />
          <Text style={[Typography.callout, styles.closeWords, { color: c.mainInk }]} numberOfLines={1}>{t('play.close_games')}</Text>
        </Animated.View>
      </Pressable>
    </GestureDetector>
  );

  const from = (up ? strip + margin : 0) + TILE_EDGE;
  const list = (
    <View style={[styles.tiles, { width: inner }, up && { paddingBottom: TILE_EDGE + safeBottom }]}>
      {shelf && web ? <WebShelf ref={first} shelf={shelf} chatId={web.chatId} top={from} tall={h} up={up} cloth={cloth} onPick={web.onPick} /> : null}
      {rows.map((row, i) => (
        <View key={row[0]} style={styles.row}>
          {row.map((id, j) => (
            <Tile
              key={id}
              ref={!shelf && i === 0 && j === 0 ? first : undefined}
              fold={folds.find((f) => f.id === id)!}
              w={(inner - TILE_EDGE * 2 - TILE_GAP * (row.length - 1)) / row.length}
              h={height}
              across={across}
              top={from + above + i * (height + TILE_GAP)}
              tall={h}
              up={up}
              busy={busy}
              onPick={onPick}
              cloth={cloth}
            />
          ))}
        </View>
      ))}
    </View>
  );

  return (
    <View style={styles.list} role="region" aria-label={t('play.games')}>
      {up ? close : null}
      <View style={[styles.page, { backgroundColor: c.page }]}>{scrolls ? <ScrollView>{list}</ScrollView> : list}</View>
      {up ? null : close}
    </View>
  );
}

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** All there is to say of a game: what it is and who for, or who is at it. */
function linesOf({ id, lacks, table }: Fold): { first: string; second: string } {
  const { min, max } = FOLD_PLAYERS[id];
  if (table) {
    // Who only watches is at the table too, and has no seat.
    const at = t('play.at_table', { count: Math.min(table.people.length, max ?? Infinity), max });
    if (table.state === 'mine') return { first: at, second: t('play.resume') };
    if (table.state === 'playing') return { first: at, second: sentence(t('play.playing_now')) };
    // Everyone it takes is there, and it has not begun: nobody waits for you.
    if (max && table.people.length >= max) return { first: at, second: sentence(t('play.waiting_now')) };
    return {
      first: t('play.waiting_you', { name: firstName(table.people[0]) }),
      second: table.missing > 0 ? plural('play.need_more', table.missing) : t('play.tap_to_sit'),
    };
  }
  const first = t(foldLineKey(id));
  if (lacks > 0) return { first, second: plural('play.lacks', lacks) };
  if (max && max > min) return { first, second: t('play.people_range', { min, max }) };
  if (id === 'chess') return { first, second: t('play.ten_minutes') };
  if (id === 'truths') return { first, second: t('play.people_min', { min }) };
  return { first, second: '' };
}

/** The one line there is room for under its name. */
function lineOf(fold: Fold, { first, second }: { first: string; second: string }): string {
  if (fold.table) return fold.table.state === 'waiting' ? first : second;
  return fold.lacks > 0 ? second : first;
}

type TileProps = {
  ref?: React.Ref<View>;
  fold: Fold;
  w: number;
  h: number;
  /** With large type its words are beside its pieces. */
  across: boolean;
  /** Where the tile begins, and how tall the whole cloth is. */
  top: number;
  tall: number;
  up: boolean;
  busy: GameKind | null;
  onPick: (id: GameKind) => void;
  cloth: ClothControls;
};

function Tile({ ref, fold, w, h, across, top, tall, up, busy, onPick, cloth }: TileProps) {
  const c = useTable();
  const { fontScale } = useWindowDimensions();
  const { id, lacks, table } = fold;
  const pressed = useSharedValue(0);
  const off = lacks > 0 && !table;
  const said = linesOf(fold);
  // Who waits is a name and a few words: two lines of it.
  const lines = table?.state === 'waiting' ? 2 : tileLines(w, fontScale);
  const art = across ? { w: ART_BESIDE, h: ART_BESIDE } : { w: w - Spacing.xl, h: artHeight(h, lines, fontScale) };

  return (
    <Pressable
      ref={ref}
      onPress={() => onPick(id)}
      onPressIn={() => pressed.set(1)}
      onPressOut={() => pressed.set(0)}
      disabled={off || busy !== null}
      accessibilityRole="button"
      aria-disabled={off}
      aria-busy={busy === id}
      accessibilityLabel={[t(foldNameKey(id)), said.first, said.second].filter(Boolean).join('. ')}
      style={[tileStyles.tile, styles.tile, across ? [styles.across, { minHeight: h }] : { height: h }, { backgroundColor: c.tile, borderColor: table ? c.band : c.tile }, ring(c.text)]}
    >
      <View style={across ? null : tileStyles.art}>
        <TileArt id={id} w={art.w} h={art.h} top={top} tall={tall} up={up} cloth={cloth} pressed={pressed} dim={off} />
      </View>
      <TileWords
        id={id}
        line={lineOf(fold, said)}
        strong={!!table}
        lines={lines}
        across={across}
        lead={table ? <Avatar uri={table.people[0]?.avatar} id={table.people[0]?.user_id} username={table.people[0]?.username ?? ''} size={22} /> : null}
      />
      {busy === id ? <ActivityIndicator size="small" color={c.text} style={styles.busy} /> : null}
    </Pressable>
  );
}

type ArtProps = {
  id: GameKind;
  w: number;
  h: number;
  top: number;
  tall: number;
  up: boolean;
  cloth: ClothControls;
  pressed: SharedValue<number>;
  dim: boolean;
};

/** The pieces of a game. They land one after the other as the cloth goes past them. */
function TileArt({ id: game, w, h, top, tall, up, cloth, pressed, dim }: ArtProps) {
  const id = useDrawingId();
  const letters = useSlipLetters();
  const items = useMemo(() => pose(game, w, h, id, letters), [game, w, h, id, letters]);
  const here = useSharedValue(0);
  const { hem, shown } = cloth;
  useEffect(() => {
    if (!shown) here.set(0);
  }, [shown, here]);
  useAnimatedReaction(
    () => isTileOut({ ay: hem.value.ay, top, h, tall, up }),
    (out) => {
      if (out && here.value === 0) here.value = 1;
    },
    [up, top, tall, h],
  );
  return (
    // Dimmed as one picture: by itself Android dims each piece, and they show through each other.
    <View pointerEvents="none" needsOffscreenAlphaCompositing={dim} style={[{ width: w, height: h }, dim && styles.dim]}>
      {items.map((p, i) => (
        <Arriving key={i} piece={p} game={game} i={i} mid={(items.length - 1) / 2} here={here} pressed={pressed} />
      ))}
    </View>
  );
}

const ROLLS: readonly GameKind[] = ['checkers', 'connect4', 'bowling'];
/** How far below its place a piece begins. */
const DROP = 90;

function Arriving({ piece, game, i, mid, here, pressed }: { piece: Placed; game: GameKind; i: number; mid: number; here: SharedValue<number>; pressed: SharedValue<number> }) {
  const still = useReduceMotion();
  const side = i - mid;
  const spin = ROLLS.includes(game) ? 90 : 14;
  const come = useDerivedValue(() => (here.value === 0 ? (still ? 1 : 0) : still ? 1 : withDelay(20 + i * 34, withSpring(1, spring(240, 0.68)))));
  const jump = useDerivedValue(() =>
    still ? 0 : withDelay(i * 18, withSpring(pressed.value, pressed.value ? spring(...SPRINGS.press) : spring(300, 0.62))),
  );
  const { r } = piece;
  const at = useAnimatedStyle(() => {
    const away = 1 - come.value;
    return {
      transform: [
        { translateX: side * 5 * jump.value },
        { translateY: DROP * away - 5 * jump.value },
        { rotate: `${r + spin * away + side * 3 * jump.value}deg` },
      ],
    };
  });
  return (
    <Animated.View style={[placeOf(piece), { width: piece.w, height: piece.h }, lying(piece), at]}>
      <Drawing svg={piece.svg} w={piece.w} h={piece.h} />
    </Animated.View>
  );
}

/** Where a browser shows the keyboard is: inside, since the strip touches the screen's edge. */
const ring = (color: string) => (Platform.OS === 'web' ? ({ outlineColor: color, outlineOffset: -6 } as object) : null);

const styles = StyleSheet.create({
  list: { flex: 1 },
  page: { flex: 1 },
  tiles: { alignSelf: 'center', padding: TILE_EDGE, gap: TILE_GAP },
  row: { flexDirection: 'row', gap: TILE_GAP },
  tile: { flex: 1, borderWidth: 2 },
  across: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingLeft: Spacing.md },
  busy: { position: 'absolute', top: Spacing.md, right: Spacing.md },
  dim: { opacity: 0.34 },
  band: { position: 'absolute', left: 0, right: 0 },
  close: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm },
  closeWords: { fontWeight: '600' },
});
