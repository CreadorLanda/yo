import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Haptics from 'expo-haptics';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';

import { plural } from '@/components/play/bits';
import { BurroResult } from '@/components/play/burro-result';
import { BurroTable, burroFoot } from '@/components/play/burro-table';
import { IrritesTable } from '@/components/play/irrites-table';
import { LudoResult } from '@/components/play/ludo-result';
import { LudoTable, ludoFoot } from '@/components/play/ludo-table';
import { SuecaResult } from '@/components/play/sueca-result';
import { SuecaTable, suecaFoot } from '@/components/play/sueca-table';
import { Cheer } from '@/components/play/cheer';
import { DuelTable, duelHeight, SideMark } from '@/components/play/duel-table';
import { FaceTile, reactionText } from '@/components/play/face-tile';
import { GameMark } from '@/components/play/game-art';
import { lifeHeight, LifeMark, LifeTable } from '@/components/play/life-table';
import { MakaCardView } from '@/components/play/maka-card';
import { handHeight, MakaTable } from '@/components/play/maka-table';
import { Floating, useTable, useTableStyles } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { PlayColors, Radii, Spacing, Typography } from '@/constants/theme';
import type { BurroView, GameId, IrritesView, LifeView, LudoView, MakaView, PlayMove, PlayPerson, PlayTable, SuecaView } from '@/data/api/play';
import type { FaceMedia } from '@/data/play-media';
import { useOffered } from '@/data/play-offered';
import { faceGrid, facesOf, firstName, gameNameKey, gameWord, MAKA, outcomeFor, playersOf, readGameId, tilesAt } from '@/data/play-model';
import { PANEL } from '@/data/play-life';
import { suecaSides } from '@/data/play-sueca';
import type { TableColors } from '@/data/play-theme';
import { usePlayAhead } from '@/hooks/use-play-ahead';
import { useSize } from '@/hooks/use-size';
import { t } from '@/i18n';

/**
 * The parts of a game table that are the same wherever it is: in a room of its
 * own, in a call, on a live.
 */

type Reaction = { id: string; userId: string; reaction: string };

const GAP = Spacing.sm;
export const REACTIONS = ['😂', '🔥', '👏', '😱', '😭', '❤️', 'hi', 'nice', 'oops', 'hurry', 'gg', 'again'];

/** One card left and said so. At none the game is over. */
const lastOne = (held: { cards: number; called: boolean }) => held.called && held.cards === 1;

/** Reactions fade on their own. */
export function useFading(reactions: Reaction[], drop: (id: string) => void): void {
  const timers = useRef(new Set<string>());
  useEffect(() => {
    for (const r of reactions) {
      if (timers.current.has(r.id)) continue;
      timers.current.add(r.id);
      setTimeout(() => {
        timers.current.delete(r.id);
        drop(r.id);
      }, 2600);
    }
  }, [reactions, drop]);
}

/** A game keeps the screen on, and a turn is felt as well as seen. */
export function useAtTheTable(myTurn: boolean): void {
  // A dark screen stops the heartbeat, and the seat goes with it. Not every
  // browser allows it, and that is no reason to stop a game.
  useEffect(() => {
    void activateKeepAwakeAsync('play').catch(() => {});
    return () => {
      void Promise.resolve(deactivateKeepAwake('play')).catch(() => {});
    };
  }, []);
  useEffect(() => {
    if (myTurn) Haptics.selectionAsync().catch(() => {});
  }, [myTurn]);
}

/**
 * The faces and the game under them. Before a game the faces have the room to
 * themselves; during one they get what the board leaves.
 */
/** Less height than this and a game cannot be played, only squeezed. */
const LEAST_GAME = 250;
const LEAST_RESULT = 130;
/** The same where people sit round the table, which holds their faces too. */
const LEAST_ROUND = 350;
const LEAST_ROUND_RESULT = 150;
/** Someone who watches a round table, over it. */
const WATCHER = 52;
/** A face narrower than this has no room for a word. */
const SMALL_FACE = 72;
/** Wider than this and a round table has people too far apart to be at it. */
const ROUND_WIDE = 940;

/** What the faces take when they are beside the board. */
const beside = (width: number) => Math.min(420, width * 0.34);

/** Games where people sit round the table instead of over a board. */
export const isRound = (game: string) => game === 'burro' || game === 'sueca' || game === 'ludo' || game === 'irrites';

/** What my cards take at the bottom of a table, for what floats above them. */
export function handRoom(table: PlayTable, me: string, { width, space, wide }: { width: number; space: number; wide: boolean }): number {
  const on = table.status !== 'lobby' && !!table.match && !table.match.over;
  // The wheel and the choices are there for whoever watches too.
  if (on && table.game === 'life') return PANEL;
  if (!on || !playersOf(table).includes(me)) return 0;
  if (table.game === MAKA) return handHeight(Math.min(wide ? width * 0.66 : width, 640));
  if (!isRound(table.game)) return 0;
  return (table.game === 'sueca' ? suecaFoot : table.game === 'ludo' || table.game === 'irrites' ? ludoFoot : burroFoot)(Math.min(width, ROUND_WIDE), space);
}

export function TableMain({
  table: given,
  me,
  media,
  skew,
  reactions,
  width,
  space,
  wide,
  leastFaces = 100,
  noteOf,
  onFace,
  onInvite,
  onMove: send,
}: {
  table: PlayTable;
  me: string;
  media: Record<string, FaceMedia>;
  skew: number;
  reactions: Reaction[];
  width: number;
  /** The height the faces and the game share. */
  space: number;
  /** Faces beside the board instead of over it. */
  wide?: boolean;
  /** The least the row of faces takes. */
  leastFaces?: number;
  noteOf?: (p: PlayPerson) => string | undefined;
  onFace?: (p: PlayPerson) => void;
  /** Given when there is a seat to offer: draws the empty one. */
  onInvite?: () => void;
  onMove: (m: PlayMove) => Promise<boolean>;
}) {
  const styles = useTableStyles(make);
  const c = useTable();
  const { table, move: onMove } = usePlayAhead(given, me, skew, send);
  const match = table.match;
  // A newer version can start a game here that this one does not know.
  const known = readGameId(table.game) !== null;
  const inGame = known && table.status !== 'lobby' && !!match;
  const over = !!match?.over;
  const shown = facesOf(table, me);
  const seats = inGame ? playersOf(table) : [];
  const cells = Math.max(1, shown.length + (onInvite ? 1 : 0));
  // Someone is writing and the keyboard took the room: the faces stay, with
  // whose turn it is, and the game is back when the keyboard goes.
  const round = isRound(table.game);
  const board = inGame && (round ? space >= (over ? LEAST_ROUND_RESULT : LEAST_ROUND) : !!wide || space >= leastFaces + (over ? LEAST_RESULT : LEAST_GAME));
  const row = board && !wide;
  // During a game the faces get what the game leaves, up to a portrait each.
  const portrait = ((width - Spacing.md * 2 - GAP * (cells - 1)) / cells) * 1.35;
  const wanted = over ? 112 : table.game === MAKA ? space * 0.36 : space - (table.game === 'life' ? lifeHeight(width) : duelHeight(table.game, width));
  const rowHeight = Math.max(leastFaces, Math.min(wanted, portrait, 260));
  // A game gives them their room, and deals its cards towards them as it comes: there is no asking first.
  const faceRoom = useSize(board && !round ? { w: wide ? beside(width) : width, h: row ? rowHeight : space } : undefined);
  // Its sides have room round the faces.
  const faces = { w: Math.max(0, faceRoom.size.w - Spacing.md * 2), h: faceRoom.size.h };
  const grid = row
    // As tall as the row is made, not as it was a moment ago: a game that begins squeezes the faces in one go.
    ? { columns: cells, w: (faces.w - GAP * (cells - 1)) / cells, h: rowHeight }
    : faceGrid(cells, faces.w, faces.h, GAP);
  // Whoever sat down after the cards were dealt is with us, and not at the table.
  const watching = board && round ? table.people.filter((p) => !seats.includes(p.user_id) && (p.user_id !== me || table.game !== 'burro')) : [];
  const strip = watching.length > 0 && space - WATCHER - GAP >= (over ? LEAST_ROUND_RESULT : LEAST_ROUND);
  // What the faces leave: the table comes with the match, not after it.
  const { size: play, ref: playRef, onLayout: onPlay } = useSize({
    w: width - (wide && board && !round ? beside(width) : 0),
    h: space - (row && !round ? rowHeight : strip ? WATCHER + GAP : 0),
  });

  // Where a face is from the top left of the game: over it, or to its left.
  const seatAt = (id: string) => {
    const box = tilesAt(cells, grid, { w: faces.w, h: row ? rowHeight : faces.h }, GAP)[shown.findIndex((p) => p.user_id === id)];
    if (!box) return undefined;
    const table = (play.w - Math.min(play.w, 640)) / 2;
    return { ...box, x: box.x + Spacing.md - table - (wide ? faces.w + Spacing.md * 2 : 0), y: box.y - (wide ? 0 : rowHeight) };
  };

  const face = (p: PlayPerson, w: number, h: number, up = match?.turn === p.user_id, placed = 0) => {
    const side = seats.indexOf(p.user_id);
    const isTurn = match && !over && up;
    const hands = match && table.game === MAKA ? (match.view as MakaView) : null;
    const car = match && 'cars' in match.view ? match.view.cars.find((v) => v.user_id === p.user_id) : undefined;
    const held = hands?.seats.find((s) => s.user_id === p.user_id);
    const said = reactions.filter((r) => r.userId === p.user_id).at(-1);
    // My own cards are in front of me, and at the end the result has everyone's place.
    const sueca = match && table.game === 'sueca' && p.user_id !== me ? (match.view as SuecaView) : null;
    // At Sueca, who is not there and who is with me.
    const chip = sueca?.seats[side]?.away ? 'play.away' : sueca && suecaSides(sueca, me).partner === p.user_id ? 'play.partner' : null;
    const dealt = match && table.game === 'burro' && !over && p.user_id !== me ? (match.view as BurroView).seats.find((s) => s.user_id === p.user_id) : undefined;
    const medal = over ? 0 : placed;
    return (
      <FaceTile
        person={p}
        me={p.user_id === me}
        face={media[p.user_id]}
        w={w}
        h={h}
        match={isTurn ? match : undefined}
        skew={skew}
        reaction={said}
        note={inGame && side < 0 ? t('play.watching') : inGame ? undefined : noteOf?.(p)}
        onPress={onFace ? () => onFace(p) : undefined}
        cornerLabel={dealt?.place || medal ? t('play.place_n', { n: dealt?.place || medal }) : held || dealt ? plural('play.cards', (held ?? dealt)!.cards) : chip ? t(chip) : car ? t('play.life_zimbos', { count: car.money }) : undefined}
        corner={
          held ? (
            <View style={[styles.held, lastOne(held) && { backgroundColor: c.gold }]}>
              <MakaCardView width={11} />
              <Text style={[styles.heldText, lastOne(held) && { color: c.goldInk }]}>{lastOne(held) ? t('play.call_maka') : held.cards}</Text>
            </View>
          ) : medal ? (
            <Medal place={medal} />
          ) : dealt ? (
            <Dealt seat={dealt} />
          ) : car ? (
            <LifeMark car={car} width={w} />
          ) : chip ? (
            // A small face keeps its room: who is across is my partner anyway.
            w < SMALL_FACE && chip === 'play.partner' ? undefined : (
              <View style={[styles.held, styles.partner]}>
                {w < SMALL_FACE ? <Ionicons name="moon" size={11} color={PlayColors.onScrim} /> : <Text style={styles.heldText}>{t(chip)}</Text>}
              </View>
            )
          ) : match && !hands && !round && side >= 0 ? (
            <SideMark game={table.game} match={match} side={side} skew={skew} />
          ) : undefined
        }
      />
    );
  };
  const tile = (p: PlayPerson) => (
    <Animated.View key={p.user_id} layout={LinearTransition.duration(200)}>
      {face(p, grid.w, grid.h)}
    </Animated.View>
  );

  const cheer = <Cheer won={outcomeFor(table, me) === 'won'} over={over} />;

  if (board && round) {
    const w = Math.min(play.w, ROUND_WIDE);
    return (
      <View style={styles.fill}>
        {strip ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.runs} contentContainerStyle={styles.watching}>
            {watching.map((p) => <View key={p.user_id}>{face(p, WATCHER, WATCHER)}</View>)}
          </ScrollView>
        ) : null}
        <View style={styles.round} ref={playRef} onLayout={onPlay}>
          {play.w > 0 ? (
            table.game === 'sueca' ? (
              <SuecaTable view={match.view as SuecaView} me={me} people={table.people} turn={match.turn} over={over} width={w} height={play.h} face={face} onMove={onMove} />
            ) : table.game === 'ludo' ? (
              <LudoTable view={match.view as LudoView} me={me} people={table.people} turn={match.turn} over={over} width={w} height={play.h} face={face} onMove={onMove} />
            ) : table.game === 'irrites' ? (
              <IrritesTable view={match.view as IrritesView} me={me} people={table.people} turn={match.turn} over={over} width={w} height={play.h} face={face} onMove={onMove} />
            ) : (
              <BurroTable view={match.view as BurroView} me={me} people={table.people} turn={match.turn} over={over} width={w} height={play.h} face={face} onMove={onMove} />
            )
          ) : null}
        </View>
        {cheer}
      </View>
    );
  }

  return (
    <View style={[styles.main, wide && board && styles.mainWide]}>
      <View
        style={[styles.faces, wide && board ? { width: beside(width) } : row ? { height: rowHeight } : { flex: 1 }]}
        ref={faceRoom.ref}
        onLayout={faceRoom.onLayout}
      >
        {faces.w > 0 ? (
          <View style={[styles.grid, { width: faces.w }]}>
            {shown.map(tile)}
            {onInvite ? (
              <Pressable
                onPress={onInvite}
                style={({ pressed }) => [styles.empty, { width: grid.w, height: grid.h }, pressed && { opacity: 0.7 }]}
                accessibilityRole="button"
              >
                <Ionicons name="person-add-outline" size={28} color={c.text} />
                <Text style={styles.strong}>{t('play.invite')}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>

      {board ? (
        <View style={table.game === MAKA ? styles.play : styles.fill} ref={playRef} onLayout={onPlay}>
          {play.w > 0 ? (
            table.game === MAKA ? (
              <MakaTable
                view={match.view as MakaView}
                me={me}
                people={table.people}
                turn={match.turn}
                over={over}
                width={Math.min(play.w, 640)}
                height={play.h}
                seatAt={seatAt}
                onMove={onMove}
              />
            ) : 'cars' in match.view ? (
              <LifeTable
                view={match.view as LifeView}
                me={me}
                people={table.people}
                turn={match.turn}
                over={over}
                width={play.w}
                height={play.h}
                onMove={onMove}
              />
            ) : (
              <DuelTable game={table.game} match={match} people={table.people} me={me} width={play.w} height={play.h} onMove={onMove} />
            )
          ) : null}
        </View>
      ) : null}
      {known ? null : <Text style={styles.old}>{t('play.update_app')}</Text>}
      {cheer}
    </View>
  );
}

/** How many cards someone has, or the place they went out in. */
function Dealt({ seat }: { seat: { cards: number; place: number } }) {
  const styles = useTableStyles(make);
  if (seat.place) return <Medal place={seat.place} />;
  return (
    <View style={styles.held}>
      <MakaCardView width={11} />
      <Text style={styles.heldText}>{seat.cards}</Text>
    </View>
  );
}

/** The place someone finished in, while the others play on. */
function Medal({ place }: { place: number }) {
  const styles = useTableStyles(make);
  const c = useTable();
  return (
    <View style={[styles.held, styles.medal, { backgroundColor: c.gold }]}>
      <Text style={[styles.heldText, { color: c.goldInk }]}>{t('play.place_n', { n: place })}</Text>
    </View>
  );
}

/** Who won and how, once a game is over. */
export function ResultCard({ table, me, children }: { table: PlayTable; me: string; children?: ReactNode }) {
  const styles = useTableStyles(make);
  const c = useTable();
  const match = table.match;
  const outcome = outcomeFor(table, me);
  if (!match?.over || !outcome) return null;
  if (table.game === 'sueca') return <SuecaResult table={table} me={me}>{children}</SuecaResult>;
  if (table.game === 'ludo' || table.game === 'irrites') return <LudoResult table={table} me={me}>{children}</LudoResult>;
  if (table.game === 'burro') return <BurroResult table={table} me={me}>{children}</BurroResult>;
  const winner = table.people.find((p) => p.user_id === match.winner);
  const reasonKey = match.reason === 'win' ? `play.reason_win_${gameWord(table.game)}` : `play.reason_${match.reason}`;
  return (
    <Animated.View entering={FadeInDown.duration(220)} style={styles.result}>
      <View style={styles.resultHead}>
        {outcome === 'won' ? <Ionicons name="trophy" size={26} color={c.win} /> : null}
        <View style={{ flex: 1 }}>
          <Text style={styles.resultTitle}>
            {outcome === 'won'
              ? t('play.you_won')
              : outcome === 'draw' || !winner
                ? t('play.draw')
                : outcome === 'lost'
                  ? t('play.you_lost')
                  : t('play.winner_is', { name: firstName(winner) })}
          </Text>
          <Text style={styles.soft}>
            {outcome === 'lost' && winner ? `${t('play.winner_is', { name: firstName(winner) })}. ` : ''}
            {match.reason ? t(reasonKey) : ''}
          </Text>
        </View>
        {children}
      </View>
    </Animated.View>
  );
}

/** The games in a row, to change the one on the table. */
export function GameRow({ value, onChange }: { value?: GameId; onChange: (g: GameId) => void }) {
  const styles = useTableStyles(make);
  const c = useTable();
  const offered = useOffered();
  // The one on the table is there, whatever this server offers.
  const games = value && !offered.includes(value) ? [value, ...offered] : offered;
  const fits = games.length <= 5;
  const row = (
    <View style={[styles.games, fits ? null : styles.gamesRun]} accessibilityRole="radiogroup" accessibilityLabel={t('play.change_game')}>
      {games.map((g) => (
        <Pressable
          key={g}
          onPress={() => g !== value && onChange(g)}
          style={({ pressed }) => [fits ? styles.game : styles.gameRuns, pressed && { opacity: 0.8 }]}
          accessibilityRole="radio"
          aria-checked={g === value}
        >
          <View style={[styles.gameBox, g === value && styles.gameOn]}>
            <GameMark game={g} size={36} />
          </View>
          <Text style={[styles.gameName, g === value && { color: c.text }]} numberOfLines={2}>{t(gameNameKey(g))}</Text>
        </Pressable>
      ))}
    </View>
  );
  return fits ? row : <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.runs}>{row}</ScrollView>;
}

/** What can be thrown at the table. */
export function ReactionTray({ onPick }: { onPick: (reaction: string) => void }) {
  const styles = useTableStyles(make);
  return (
    <Floating style={styles.tray}>
      {REACTIONS.map((r) => (
        <Pressable
          key={r}
          onPress={() => onPick(r)}
          style={({ pressed }) => [/^[a-z]/.test(r) ? styles.say : styles.emoji, pressed && { opacity: 0.6 }]}
          accessibilityRole="button"
          accessibilityLabel={reactionText(r)}
        >
          <Text style={/^[a-z]/.test(r) ? styles.sayText : styles.emojiText}>{reactionText(r)}</Text>
        </Pressable>
      ))}
    </Floating>
  );
}

const make = (c: TableColors) => StyleSheet.create({
  fill: { flex: 1 },
  /** What flies from a face, or to one, is over it. */
  play: { flex: 1, alignItems: 'center', zIndex: 1 },
  strong: { ...Typography.bodyStrong, color: c.text },
  soft: { ...Typography.caption, color: c.soft },
  main: { flex: 1 },
  round: { flex: 1, alignItems: 'center' },
  watching: { flexGrow: 1, justifyContent: 'center', gap: GAP, paddingHorizontal: Spacing.md, paddingBottom: GAP },
  medal: { paddingLeft: 8 },
  partner: { paddingLeft: 8 },
  old: { ...Typography.body, color: c.text, textAlign: 'center', padding: Spacing.lg },
  mainWide: { flexDirection: 'row' },
  faces: { paddingHorizontal: Spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP, justifyContent: 'center', alignContent: 'center', flex: 1 },
  empty: {
    borderRadius: Radii.xl,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  held: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 24, paddingLeft: 6, paddingRight: 8, borderRadius: Radii.pill, backgroundColor: PlayColors.scrim },
  heldText: { ...Typography.label, color: PlayColors.onScrim, fontVariant: ['tabular-nums'] },
  result: { padding: Spacing.lg, borderRadius: Radii.xl, backgroundColor: c.pane },
  resultHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  resultTitle: { ...Typography.h2, color: c.text },
  games: { flexDirection: 'row', gap: Spacing.xs, marginTop: Spacing.xs },
  gamesRun: { gap: Spacing.sm },
  runs: { flexGrow: 0 },
  game: { flex: 1, alignItems: 'center', gap: Spacing.xs },
  gameRuns: { width: 72, alignItems: 'center', gap: Spacing.xs },
  gameBox: { alignSelf: 'stretch', height: 60, borderRadius: Radii.lg, borderWidth: 2, borderColor: 'transparent', backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center' },
  gameOn: { borderColor: c.focus },
  gameName: { ...Typography.micro, color: c.soft, textAlign: 'center' },
  tray: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Spacing.sm, padding: Spacing.md },
  emoji: { width: 46, height: 44, alignItems: 'center', justifyContent: 'center' },
  emojiText: { fontSize: 28, lineHeight: 36 },
  say: { minHeight: 36, justifyContent: 'center', paddingHorizontal: Spacing.md, borderRadius: Radii.pill, backgroundColor: c.quiet },
  sayText: { ...Typography.label, color: c.text },
});
