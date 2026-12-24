import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useRef } from 'react';
import { AccessibilityInfo, ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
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

import { plural } from '@/components/play/bits';
import type { ClothControls } from '@/components/play/cloth';
import { ClothGround } from '@/components/play/cloth-ground';
import { Drawing, useDrawingId } from '@/components/play/drawing';
import { arrange, FOLD_WORDS, type Placed } from '@/components/play/drawings/arrange';
import { placeOf, useSlipLetters } from '@/components/play/game-art';
import { GameName } from '@/components/play/game-name';
import { useTable } from '@/components/play/table-theme';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { PlayColors, Radii, Spacing, Typography } from '@/constants/theme';
import { smooth, spring, SPRINGS } from '@/data/cloth-shape';
import { FOLD_PLAYERS, foldHeights, TIGHT, type Fold } from '@/data/play-list';
import { firstName, gameNameKey } from '@/data/play-model';
import type { ClothId } from '@/data/play-theme';
import { withAlpha } from '@/data/theme-model';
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
  busy: ClothId | null;
  onPick: (id: ClothId) => void;
  cloth: ClothControls;
};

/**
 * The games, one fold of cloth each: its name, what it is, how many it takes,
 * and its own pieces. A fold where someone already waits says so, and a tap
 * sits you down.
 */
export function GamesList({ folds, w, h, place, safeTop, safeBottom, busy, onPick, cloth }: Props) {
  const { fontScale } = useWindowDimensions();
  const c = useTable();
  const up = place !== 'chat';
  const low = h - (up ? safeTop + safeBottom : safeBottom) < TIGHT + 50;
  const strip = low ? STRIP.tight : STRIP.roomy;
  // What is left of the strip under the thumb is the phone's own margin.
  const margin = up ? safeTop : Math.max(safeBottom, low ? 4 : 8);
  const space = h - strip - margin - (up ? safeBottom : 0);
  const { rows, scrolls } = useMemo(() => foldHeights({ space, ids: folds.map((f) => f.id), fontScale }), [space, folds, fontScale]);

  // Someone who came by keyboard or by ear goes on from the first game.
  const first = useRef<View>(null);
  const { open, progress } = cloth;
  useEffect(() => {
    if (!open || !first.current) return;
    if (Platform.OS === 'web') (first.current as unknown as HTMLElement).focus({ preventScroll: true });
    else AccessibilityInfo.sendAccessibilityEvent(first.current, 'focus');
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
        <Animated.View style={[styles.close, words]}>
          <Ionicons name={up ? 'chevron-down' : 'chevron-up'} size={20} color={c.mainInk} />
          <Text style={[Typography.callout, styles.closeWords, { color: c.mainInk }]} numberOfLines={1}>{t('play.close_games')}</Text>
        </Animated.View>
      </Pressable>
    </GestureDetector>
  );

  let top = up ? strip + margin : 0;
  const list = rows.map((row, i) => {
    const at = top;
    top += row.h;
    const last = i === rows.length - 1;
    const extra = up && last ? safeBottom : 0;
    return (
      <View key={row.ids[0]} style={[styles.row, scrolls ? { minHeight: row.h + extra } : { height: row.h + extra }]}>
        {row.ids.map((id, j) => {
          const fold = folds.find((f) => f.id === id)!;
          return (
            <FoldView
              key={id}
              ref={i === 0 && j === 0 ? first : undefined}
              fold={fold}
              part={row.ids.length === 1 ? null : j === 0 ? 'left' : 'right'}
              w={w / row.ids.length}
              h={row.h}
              top={at}
              tall={h}
              tight={space < TIGHT}
              up={up}
              busy={busy}
              onPick={onPick}
              cloth={cloth}
              lip={i > 0 || up}
            />
          );
        })}
      </View>
    );
  });

  return (
    <View style={styles.list} role="region" aria-label={t('play.games')}>
      {up ? close : null}
      {scrolls ? <ScrollView style={styles.scroll} contentContainerStyle={styles.grown}>{list}</ScrollView> : <View style={styles.scroll}>{list}</View>}
      {up ? null : close}
    </View>
  );
}

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** What a fold says under its name: what it is and who for, or who is at it. */
function linesOf({ id, lacks, table }: Fold): { first: string; second: string } {
  const { min, max } = FOLD_PLAYERS[id];
  if (table) {
    if (table.state === 'mine') return { first: t('play.at_table', { count: table.people.length, max }), second: t('play.resume') };
    if (table.state === 'playing') return { first: t('play.at_table', { count: table.people.length, max }), second: sentence(t('play.playing_now')) };
    // Everyone it takes is there, and it has not begun: nobody waits for you.
    if (max && table.people.length >= max) return { first: t('play.at_table', { count: table.people.length, max }), second: sentence(t('play.waiting_now')) };
    return {
      first: t('play.waiting_you', { name: firstName(table.people[0]) }),
      second: table.missing > 0 ? plural('play.need_more', table.missing) : t('play.tap_to_sit'),
    };
  }
  const first = t(id === 'maka' ? 'play.fold_maka' : id === 'truths' ? 'play.fold_truths' : 'play.fold_duel');
  if (lacks > 0) return { first, second: plural('play.lacks', lacks) };
  if (id === 'maka') return { first, second: t('play.people_range', { min, max }) };
  if (id === 'chess') return { first, second: t('play.ten_minutes') };
  if (id === 'truths') return { first, second: t('play.people_min', { min }) };
  return { first, second: '' };
}

type FoldProps = {
  ref?: React.Ref<View>;
  fold: Fold;
  /** One of two that share a row. */
  part: 'left' | 'right' | null;
  w: number;
  h: number;
  /** Where the fold begins, and how tall the whole cloth is. */
  top: number;
  tall: number;
  tight: boolean;
  up: boolean;
  busy: ClothId | null;
  onPick: (id: ClothId) => void;
  cloth: ClothControls;
  /** It lies over the one before it, and throws a little shadow on it. */
  lip: boolean;
};

function FoldView({ ref, fold, part, w, h, top, tall, tight, up, busy, onPick, cloth, lip }: FoldProps) {
  const { fontScale } = useWindowDimensions();
  const { id, lacks, table } = fold;
  const ground = useTable().cloth[id];
  const pressed = useSharedValue(0);
  const off = lacks > 0 && !table;
  const { first, second } = linesOf(fold);
  const slim = id === 'truths';
  const inner = Math.min(w, part ? MOST / 2 : MOST);

  const size = slim ? (tight ? 20 : 26) : part ? (tight ? 30 : 34) : tight ? 36 : Math.min(52, Math.max(34, inner * 0.134));
  const left = part ? (tight ? 14 : 16) : 20;
  const words = (slim ? 230 : FOLD_WORDS) * fontScale;
  // Where the type leaves the pieces no room, the words have it all.
  const room = part ? true : inner - left - words > (slim ? 40 : 80);
  const state = table || off;
  // On a low screen its name takes two lines, and says it all.
  const small = tight && id === 'connect4' && !table;
  // The fan of Maka reaches furthest, and who waits is a longer line than what the game is.
  const reach = id === 'maka' ? words + (table ? 38 : 12) : words;
  // Two lines about people take the room of some of the art, where there is half of it.
  const scale = part && state ? 0.72 : 1;

  return (
    <Pressable
      ref={ref}
      onPress={() => onPick(id)}
      onPressIn={() => pressed.set(1)}
      onPressOut={() => pressed.set(0)}
      disabled={off || busy !== null}
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy: busy === id }}
      accessibilityLabel={[t(slim ? 'game.title' : gameNameKey(id)), first, second].filter(Boolean).join('. ')}
      style={[styles.fold, lip && styles.lip, part === 'right' && styles.over, ring(ground.ink)]}
    >
      <ClothGround cloth={ground} />
      <View style={[styles.inner, { width: inner }, part ? { alignSelf: part === 'left' ? 'flex-end' : 'flex-start' } : styles.middle]}>
        {room ? <FoldArt id={id} w={inner} h={h} scale={scale} words={reach} top={top} tall={tall} up={up} cloth={cloth} pressed={pressed} dim={off} /> : null}
        <View
          style={[
            { paddingLeft: left, paddingTop: (tight ? 18 : 24) - (slim ? 1 : 0), paddingBottom: Spacing.sm },
            part ? { paddingRight: Spacing.sm } : room ? { width: left + Math.max(words, inner * 0.45) } : { paddingRight: left },
          ]}
        >
          <View style={part && id === 'connect4' ? { maxWidth: inner * 0.62 * Math.max(1, fontScale) } : null}>
            <GameName id={id} size={size} color={ground.ink} />
          </View>
          {small ? null : <Text style={[styles.line, { marginTop: tight || slim || part ? 3 : 6, color: ground.ink }]}>{part && state ? (table?.state === 'waiting' ? first : second) : first}</Text>}
          {part || (!second && busy !== id) ? null : (
            <View style={styles.second}>
              {table && !tight ? (
                <View style={styles.faces}>
                  {table.people.slice(0, 4).map((p, i) => (
                    <View key={p.user_id} style={[styles.face, { backgroundColor: ground.ground }, i > 0 && styles.overlap]}>
                      <Avatar uri={p.avatar} id={p.user_id} username={p.username} size={26} />
                    </View>
                  ))}
                </View>
              ) : null}
              {busy === id ? (
                <ActivityIndicator size="small" color={ground.ink} />
              ) : (
                <Text style={[styles.line, styles.shrink, state ? styles.strong : null, { color: ground.ink }]}>{second}</Text>
              )}
            </View>
          )}
          {part && busy === id ? <ActivityIndicator size="small" color={ground.ink} style={styles.spin} /> : null}
        </View>
      </View>
    </Pressable>
  );
}

type ArtProps = {
  id: ClothId;
  w: number;
  h: number;
  /** Smaller, in the same corner. */
  scale: number;
  words: number;
  top: number;
  tall: number;
  up: boolean;
  cloth: ClothControls;
  pressed: SharedValue<number>;
  dim: boolean;
};

/** The pieces of a fold. They land one after the other as the cloth goes past them. */
function FoldArt({ id: game, w, h, scale, words, top, tall, up, cloth, pressed, dim }: ArtProps) {
  const id = useDrawingId();
  const letters = useSlipLetters();
  const { items, squares } = useMemo(() => arrange(game, w * scale, h * scale, id, letters, words), [game, w, h, scale, id, letters, words]);
  const here = useSharedValue(0);
  const { hem, shown } = cloth;
  useEffect(() => {
    if (!shown) here.set(0);
  }, [shown, here]);
  useAnimatedReaction(
    () => {
      const { ay } = hem.value;
      // The folds come with the cloth: how much of this one is out by now.
      return up ? ay > 60 && top + Math.max(0, tall - ay) + h * 0.5 < tall : ay > 96 && top + Math.min(0, ay - tall) + h * 0.45 > 0;
    },
    (out) => {
      if (out && here.value === 0) here.value = 1;
    },
    [up, top, tall, h],
  );
  return (
    <View pointerEvents="none" style={[styles.art, { width: w * scale, height: h * scale }, dim && styles.dim]}>
      {squares.map((s) => (
        <View key={s.x} style={{ position: 'absolute', left: s.x, top: s.y, width: s.size, height: s.size, backgroundColor: s.fill }} />
      ))}
      {items.map((p, i) => (
        <Arriving key={i} piece={p} game={game} i={i} mid={(items.length - 1) / 2} here={here} pressed={pressed} />
      ))}
    </View>
  );
}

const ROLLS: readonly ClothId[] = ['checkers', 'connect4'];
const CARDS: readonly ClothId[] = ['maka', 'truths'];

function Arriving({ piece, game, i, mid, here, pressed }: { piece: Placed; game: ClothId; i: number; mid: number; here: SharedValue<number>; pressed: SharedValue<number> }) {
  const still = useReduceMotion();
  const side = i - mid;
  const drop = game === 'truths' ? 100 : 170;
  const spin = ROLLS.includes(game) ? 90 : 14;
  const hop = 13 + (game === 'chess' ? Math.abs(side) * 4 : 0);
  const come = useDerivedValue(() => (here.value === 0 ? (still ? 1 : 0) : still ? 1 : withDelay(20 + i * 34, withSpring(1, spring(240, 0.68)))));
  const jump = useDerivedValue(() =>
    still ? 0 : withDelay(i * 18, withSpring(pressed.value, pressed.value ? spring(...SPRINGS.press) : spring(300, 0.62))),
  );
  const { r } = piece;
  const at = useAnimatedStyle(() => {
    const away = 1 - come.value;
    return {
      transform: [
        { translateX: 26 * away + side * 9 * jump.value },
        { translateY: drop * away - hop * jump.value },
        { rotate: `${r + spin * away + side * 3.4 * jump.value}deg` },
      ],
    };
  });
  const card = CARDS.includes(game);
  return (
    <Animated.View style={[placeOf(piece), { width: piece.w, height: piece.h }, card && [styles.card, { borderRadius: piece.w * 0.092 }], at]}>
      <Drawing svg={piece.svg} w={piece.w} h={piece.h} />
    </Animated.View>
  );
}

/** Where a browser shows the keyboard is: inside, since folds touch each other and the screen's edge. */
const ring = (color: string) => (Platform.OS === 'web' ? ({ outlineColor: color, outlineOffset: -6 } as object) : null);

const shade = (alpha: number) => withAlpha(PlayColors.clothShade, alpha);
const styles = StyleSheet.create({
  list: { flex: 1 },
  scroll: { flex: 1 },
  grown: { flexGrow: 1 },
  row: { flexDirection: 'row' },
  fold: { flex: 1, overflow: 'hidden' },
  lip: { boxShadow: `0 -3px 12px ${shade(0.22)}` },
  over: { boxShadow: `-4px 0 10px ${shade(0.28)}` },
  inner: { flex: 1 },
  middle: { alignSelf: 'center' },
  line: { ...Typography.callout },
  strong: { fontWeight: '700' },
  second: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: 2 },
  shrink: { flexShrink: 1 },
  faces: { flexDirection: 'row' },
  face: { padding: 2, borderRadius: Radii.pill },
  overlap: { marginLeft: -10 },
  spin: { alignSelf: 'flex-start', marginTop: Spacing.xs },
  art: { position: 'absolute', right: 0, bottom: 0 },
  dim: { opacity: 0.34 },
  card: { boxShadow: `0 1px 1px ${shade(0.25)}, 0 5px 10px ${shade(0.28)}` },
  close: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm },
  closeWords: { fontWeight: '600' },
});
