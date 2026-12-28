import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ControlDock, RoundControl } from '@/components/call/call-ui';
import { LiveGround } from '@/components/live/live-parts';
import { TableButton } from '@/components/play/bits';
import { GameCard } from '@/components/play/game-card';
import { GameMark } from '@/components/play/game-art';
import { GameTile } from '@/components/play/game-tile';
import { GamesButton, GamesFromBelow } from '@/components/play/games-button';
import { GamesCorner, RECEDES, type GamesCornerHandle } from '@/components/play/games-corner';
import { GameOptions } from '@/components/play/table-options';
import { PlaceTable } from '@/components/play/place-table';
import { GameRow, ResultCard, TableMain } from '@/components/play/table-view';
import { TablePreview, useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import type { BurroView, FrenchCard, GameId, IrritesView, LifeView, LudoView, PlayCard, PlayMatch, PlayPerson, PlayTable, SuecaHand, SuecaView } from '@/data/api/play';
import { dockSizes } from '@/data/call-grid';
import type { CornerForm } from '@/data/games-door';
import { foldLineKey, foldsFor } from '@/data/play-list';
import { lifeSample } from '@/data/play-life-sample';
import { GAME_IDS, MAKA, readGameId } from '@/data/play-model';
import { tableColors, type GameKind } from '@/data/play-theme';
import { DEFAULT_LAYOUT } from '@/data/theme-model';
import { packTokens, THEME_PACKS } from '@/data/theme-packs';
import { setLocale, t } from '@/i18n';

/**
 * The games' parts in any theme and at any size, for dev builds: no account,
 * no server, and nobody's own theme touched.
 *
 *   /dev/games?scene=list&theme=<pack>&scheme=dark&black=1&w=320&h=640&lang=pt
 *   /dev/games?scene=corner&form=small
 *   /dev/games?scene=button&picture=1
 *   /dev/games?scene=table&game=chess
 *   /dev/games?scene=table&game=burro&n=5&phase=give&cards=14
 *   /dev/games?scene=table&game=burro&n=4&phase=takes
 *   /dev/games?scene=table&game=burro&n=4&phase=may&cards=7
 *   /dev/games?scene=table&game=sueca&phase=shown&cards=7
 *   /dev/games?scene=table&game=life&ask=house
 *   /dev/games?scene=table&game=ludo&phase=choose&n=3
 */

const SCENES = ['corner', 'list', 'waiting', 'lacking', 'button', 'call', 'card', 'table', 'over', 'names', 'themes'] as const;
type Scene = (typeof SCENES)[number];
const FORMS: readonly CornerForm[] = ['full', 'small', 'tucked', 'gone'];
const GAMES: readonly GameKind[] = [MAKA, 'burro', 'sueca', 'ludo', 'irrites', 'life', 'bowling', 'chess', 'checkers', 'connect4', 'truths'];
const HEADER = 80;

const person = (id: string, name: string): PlayPerson => ({
  user_id: id, name, username: name.toLowerCase(), avatar: '', seat: 0, wins: 0, media_ok: true, ready: false, friend: true,
});
const NELO = person('n', 'Nelo');
const TETA = person('t', 'Teta');
const DOMINGAS = person('d', 'Domingas');
const MORE = [NELO, TETA, DOMINGAS, person('k', 'Kiluanji'), person('w', 'Weza')];
const table = (game: GameId, people: PlayPerson[], status: PlayCard['status'] = 'lobby'): PlayCard => ({
  id: game, game, access: 'friends', status, host_id: people[0].user_id, from_chat: true, people, max_people: 8, can: 'join', friend: true, created_at: '2026-01-01T00:00:00Z',
});

function themeOf(id: string | undefined, dark: boolean, black: boolean) {
  const pack = THEME_PACKS.find((p) => p.id === id) ?? THEME_PACKS[0];
  return tableColors(packTokens(pack, dark ? 'dark' : 'light', black || undefined), { ...DEFAULT_LAYOUT, ...pack.layout }, dark);
}

export default function GamesGallery() {
  const q = useLocalSearchParams<Record<string, string>>();
  const [scene, setScene] = useState<Scene>(SCENES.find((s) => s === q.scene) ?? 'corner');
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  if (q.lang === 'pt' || q.lang === 'en') setLocale(q.lang);
  const w = Number(q.w) || window.width;
  const h = Number(q.h) || window.height;
  const colors = themeOf(q.theme, q.scheme === 'dark', q.black === '1');
  const top = Number(q.top) || insets.top;
  const bottom = Number(q.bottom) || insets.bottom;

  if (scene === 'themes') return <Themes />;
  return (
    <TablePreview value={colors}>
      <View style={[styles.stage, { width: w, height: h, backgroundColor: colors.ground }]}>
        {scene === 'names' ? (
          <Names />
        ) : scene === 'card' ? (
          <Cards w={w} top={top} />
        ) : (scene === 'table' || scene === 'over') && q.game === 'burro' ? (
          <AtBurro key={`${scene} ${q.phase} ${q.n} ${q.cards}`} over={scene === 'over'} n={Number(q.n) || 4} phase={q.phase ?? 'follow'} cards={Number(q.cards) || 6} w={w} h={h} top={top} bottom={bottom} />
        ) : (scene === 'table' || scene === 'over') && q.game === 'sueca' ? (
          <AtSueca key={`${scene} ${q.phase} ${q.cards} ${q.place}`} place={q.place === '1'} over={scene === 'over'} phase={q.phase ?? 'follow'} cards={Number(q.cards) || 10} w={w} h={h} top={top} bottom={bottom} />
        ) : (scene === 'table' || scene === 'over') && q.game === 'ludo' ? (
          <AtLudo key={`${scene} ${q.phase} ${q.n} ${q.place}`} place={q.place === '1'} over={scene === 'over'} n={Number(q.n) || 4} phase={q.phase ?? 'roll'} w={w} h={h} top={top} bottom={bottom} />
        ) : (scene === 'table' || scene === 'over') && q.game === 'irrites' ? (
          <AtIrrites key={`${scene} ${q.phase} ${q.n}`} over={scene === 'over'} n={Number(q.n) || 4} phase={q.phase ?? 'choose'} w={w} h={h} top={top} bottom={bottom} />
        ) : scene === 'table' || scene === 'over' ? (
          <AtTable key={`${scene} ${q.game}`} over={scene === 'over'} game={readGameId(q.game) ?? MAKA} ask={q.ask as LifeView['ask']} w={w} h={h} top={top} bottom={bottom} />
        ) : scene === 'call' || scene === 'button' ? (
          <OverCall key={scene} scene={scene} w={w} bottom={bottom} picture={q.picture === '1'} />
        ) : (
          <OverChat key={scene} scene={scene} w={w} h={h} top={top} bottom={bottom} form={FORMS.find((f) => f === q.form) ?? 'full'} />
        )}
        {q.scene ? null : (
          <ScrollView horizontal style={[styles.scenes, { bottom: bottom + 64 }]} contentContainerStyle={styles.sceneRow}>
            {SCENES.map((s) => (
              <Pressable key={s} onPress={() => setScene(s)} style={[styles.scene, { backgroundColor: colors.quiet }]}>
                <Text style={[Typography.label, { color: colors.text }]}>{s}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
      </View>
    </TablePreview>
  );
}

type HungProps = { scene: Scene; w: number; h: number; top: number; bottom: number };

const foldsOf = (scene: Scene) =>
  foldsFor({
    people: scene === 'lacking' ? 1 : 6,
    me: 'me',
    bowling: true,
    offered: GAME_IDS,
    tables: scene === 'waiting' ? [table(MAKA, [NELO, TETA]), table('chess', [DOMINGAS]), table('checkers', [TETA, NELO], 'playing')] : [],
  });

/** The corner of a group, and the list over the chat. */
function OverChat({ scene, w, h, top, bottom, form }: HungProps & { form: CornerForm }) {
  const c = useTable();
  const corner = useRef<GamesCornerHandle>(null);
  const over = useSharedValue(0);
  const back = useAnimatedStyle(() => ({ transform: [{ scale: 1 - over.value * RECEDES.size }] }));
  const from = top + HEADER;
  useEffect(() => {
    if (scene !== 'corner') corner.current?.open();
  }, [scene]);
  return (
    <>
      <Animated.View style={[styles.thread, back]}>
        {['Alguém para uma maka?', 'Já abro a mesa', 'Hoje ganho eu'].map((words, i) => (
          <View key={words} style={[styles.bubble, i === 1 ? styles.mine : null, { backgroundColor: i === 1 ? c.main : c.quiet }]}>
            <Text style={[Typography.body, { color: i === 1 ? c.mainInk : c.text }]}>{words}</Text>
          </View>
        ))}
      </Animated.View>
      <View style={[styles.header, { height: from, borderColor: c.line, backgroundColor: c.ground }]}>
        <Text style={[Typography.h3, { color: c.text }]}>Malta do Kilamba</Text>
      </View>
      <View style={[styles.area, { top: from, width: w, height: h - from }]} pointerEvents="box-none">
        <GamesCorner
          ref={corner}
          door="corner"
          form={form}
          w={w}
          h={h - from}
          folds={foldsOf(scene)}
          safeBottom={bottom}
          busy={null}
          onPick={() => corner.current?.leave()}
          over={over}
        />
      </View>
    </>
  );
}

/** The row of a call with its games' button, over a camera or not, and the list that comes up from it. */
function OverCall({ scene, w, bottom, picture }: Pick<HungProps, 'scene' | 'w' | 'bottom'> & { picture: boolean }) {
  const button = useRef<View>(null);
  const [picking, setPicking] = useState(scene === 'call');
  const nothing = () => {};
  return (
    <>
      <LiveGround picture={picture}>
        <View style={[styles.call, picture && styles.camera, { paddingBottom: bottom }]}>
          <ControlDock>
            <RoundControl icon="volume-high" active label={t('call.speaker')} onPress={nothing} />
            <RoundControl icon="videocam" label={t('call.camera')} onPress={nothing} />
            <RoundControl icon="mic" label={t('call.mute')} onPress={nothing} />
            <GamesButton ref={button} size={dockSizes(w).games} expanded={picking} onPress={() => setPicking(true)} />
            <RoundControl icon="camera-reverse" label={t('call.flip_camera')} onPress={nothing} />
            <RoundControl icon="call" label={t('call.hang_up')} danger onPress={nothing} />
          </ControlDock>
        </View>
      </LiveGround>
      <GamesFromBelow
        visible={picking}
        button={button}
        people={6}
        place="call"
        onPick={() => setPicking(false)}
        onPage={() => setPicking(false)}
        onClose={() => setPicking(false)}
      />
    </>
  );
}

/** What a chat and a story show of a table: empty, waiting, playing, and with no way in. */
function Cards({ w, top }: { w: number; top: number }) {
  const at = (count: number, max: number) => t('play.at_table', { count, max });
  const card = (game: GameId, people: PlayPerson[], line: string, label: string, more: object = {}) => (
    <GameCard key={`${game} ${label}`} game={game} people={people} line={line} label={label} name={`${game}. ${line}`} width={Math.min(236, w * 0.62)} onPress={() => {}} {...more} />
  );
  return (
    <ScrollView contentContainerStyle={[styles.cards, { paddingTop: top + Spacing.md }]}>
      {card(MAKA, [NELO, TETA, DOMINGAS], at(3, 4), t('play.join'))}
      {card('checkers', [], t('play.about_checkers'), t('play.play_now'))}
      {card('chess', [DOMINGAS], t('play.waiting_you', { name: 'Domingas' }), t('play.join'))}
      {card('connect4', [NELO, TETA], `${at(2, 2)}, ${t('play.playing_now')}`, t('play.resume'))}
      {card(MAKA, [NELO], `${at(1, 4)}, ${t('play.waiting_now')}`, t('play.ask'), { large: true, width: undefined })}
      {card('chess', [NELO, TETA], `${at(2, 2)}, ${t('play.playing_now')}`, t('play.chat_only'), { large: true, width: undefined, off: true })}
    </ScrollView>
  );
}

const ME = person('me', 'Eu');
const HAND = [['r', '7'], ['r', '2'], ['y', 'skip'], ['g', '4'], ['b', '9'], ['b', 'reverse']] as const;

/** A table in the middle of a game, or right after one. */
function AtTable({ game, ask, over, w, h, top, bottom }: { game: GameId; ask?: LifeView['ask']; over: boolean; w: number; h: number; top: number; bottom: number }) {
  const [now] = useState(() => Date.now());
  const [foot, setFoot] = useState(0);
  const at = (ms: number) => new Date(now + ms).toISOString();
  const people = game === 'life' ? [ME, NELO, TETA, DOMINGAS, person('k', 'Kiame'), person('z', 'Zola')].map((p, seat) => ({ ...p, seat })) : game === MAKA ? [ME, NELO, TETA].map((p, seat) => ({ ...p, seat })) : [ME, NELO];
  const duel = { players: ['me', 'n'] as [string, string], bank_ms: [512000, 377000] as [number, number], side: 0, draw_by: -1, plies: 12 };
  const view: PlayMatch['view'] =
    game === MAKA
      ? {
          seats: [{ user_id: 'me', cards: 6, called: false }, { user_id: 'n', cards: 1, called: true }, { user_id: 't', cards: 4, called: false }],
          hand: HAND.map(([color, value], id) => ({ id, color, value })), playable: [0, 1, 4], can_draw: true, can_pass: false, can_call: true, exposed: '',
          top: { id: 40, color: 'r', value: '9' }, color: 'r', dir: 1, deck_size: 61, event: { seq: 4, kind: 'play', by: 't', card: { id: 40, color: 'r', value: '9' } },
        }
      : game === 'life'
        ? lifeSample(people.map((p) => p.user_id), over, ask)
      : game === 'chess'
        ? { ...duel, board: 'r.bqkb.r.pppp...p.n..n.p...Np.....B.P.....N..P..PPPP..PPR.BQK..R'.padEnd(64, '.').slice(0, 64), last: [62, 45], check: false, legal: {}, moves: [], taken: 'pP' }
        : game === 'checkers'
          ? { ...duel, board: '.b.b.b.bb.b.b.b..b.b.b.b................w.w.w.w..w.w.w.ww.w.w.w.', last_path: [], last_taken: [], legal: [] }
          : { ...duel, board: '...................0......10.....0110..'.padEnd(42, '.').slice(0, 42), last: 33, legal: [0, 1, 2, 3, 4, 5, 6] };
  const table: PlayTable = {
    id: 'x', host_id: 'me', game, access: 'friends', origin: 'table', status: over ? 'finished' : 'playing', from_chat: true, version: 1, people, requests: [],
    match: { view, turn: 'me', turn_started_at: at(-8000), turn_deadline: at(17000), over, winner: over ? (game === 'life' ? 'z' : 'me') : undefined, reason: over ? (game === 'chess' ? 'checkmate' : 'win') : undefined },
    can_run: true, media_open: false, min_players: 2, max_players: people.length, now: at(0),
  };
  return (
    <View style={{ flex: 1, paddingTop: top, paddingBottom: bottom + Spacing.md }}>
      <TableMain table={table} me="me" media={{}} skew={0} reactions={[]} width={w} space={h - top - bottom - foot - Spacing.md} wide={w >= 900} onMove={async () => true} />
      <View style={styles.foot} onLayout={(e) => setFoot(e.nativeEvent.layout.height)}>
        {over ? (
          <>
            <ResultCard table={table} me="me" />
            <GameRow value={game} onChange={() => {}} />
            <TableButton tone="main" label={t('play.again')} onPress={() => {}} />
          </>
        ) : null}
      </View>
    </View>
  );
}

/** Burro with `n` people: following, drawing, picking up the table, giving the lead away, out of the game, and the ways it ends. */
function AtBurro({ over, n, phase, cards, w, h, top, bottom }: { over: boolean; n: number; phase: string; cards: number; w: number; h: number; top: number; bottom: number }) {
  const [now] = useState(() => Date.now());
  const [foot, setFoot] = useState(0);
  const at = (ms: number) => new Date(now + ms).toISOString();
  const people = [ME, ...MORE.slice(0, n - 1)].map((p, seat) => ({ ...p, seat }));
  const card = (id: number): FrenchCard => ({ id, suit: (['h', 'd', 's', 'c'] as const)[Math.floor(id / 13)], rank: (id % 13) + 2 });
  const ids = [11, 8, 2, 50, 37, 22, 27, 12, 45, 5, 33, 18, 41, 25, 0, 30, 47, 16, 9, 36, 3, 21, 43, 14, 28];
  // A moment after it opens the table is picked up: by me with `takes`, and with `taken` by whoever comes after me.
  const taker = phase === 'takes' ? 'me' : phase === 'taken' ? 'n' : undefined;
  const [took, setTook] = useState(false);
  useEffect(() => {
    if (!taker) return;
    const id = setTimeout(() => setTook(true), 1500);
    return () => clearTimeout(id);
  }, [taker]);
  const take = phase === 'take' || phase === 'takes';
  const draw = phase === 'draw' || take;
  const suit = draw ? ('c' as const) : ('h' as const);
  const none = phase === 'give' || phase === 'out' || phase === 'late' || over;
  const hand = none ? [] : ids.slice(0, cards).map(card).filter((c) => !draw || c.suit !== 'c');
  const lead = phase === 'lead' || phase === 'give';
  const trick = lead ? [] : people.slice(1).map((p, i) => ({ by: p.user_id, card: card(draw ? 42 + i * 2 : [6, 10, 1, 4, 7][i]) }));
  const places = over || phase === 'out' ? people.map((_, i) => (i === (over && phase === 'lost' ? n - 1 : 0) ? 1 : 0)) : people.map((_, i) => (n > 3 && i === 2 ? 1 : 0));
  const order = [...people.map((p) => p.user_id)];
  if (phase === 'lost') order.reverse();
  const view: BurroView = {
    seats: people.map((p, i) => ({ user_id: p.user_id, cards: places[i] ? 0 : [hand.length, 3, 1, 12, 5, 2][i], place: over ? (order.indexOf(p.user_id) + 1) % n : places[i], gone: phase === 'late' && !i })),
    hand, phase: over ? 'over' : lead ? (phase as 'lead' | 'give') : 'follow', ply: 9, suit: lead ? '' : suit, trick, stock: over ? 9 : take ? 0 : 17, discard: 8,
    playable: draw || none ? [] : hand.filter((c) => lead || c.suit === suit).map((c) => c.id), can_draw: draw, must_take: take, may_draw: phase === 'may', can_give: phase === 'give', left: people[n - 1].user_id, right: 'n',
    event: { seq: 12, kind: phase === 'deal' ? 'deal' : 'play', by: 'n' }, standings: over ? order : undefined, burro: over ? order[n - 1] : undefined,
    ...(took && taker ? {
      hand: taker === 'me' ? [...hand, card(17), ...trick.map((p) => p.card)] : hand,
      phase: 'lead' as const, suit: '' as const, trick: [], can_draw: false, must_take: false,
      last_trick: { cards: trick, winner: people[n - 1].user_id, seq: 13, taker }, event: { seq: 13, kind: 'take' as const, by: taker, count: 1 },
    } : {}),
  };
  const turn = took ? people[n - 1].user_id : phase === 'out' || phase === 'late' || phase === 'taken' ? 'n' : 'me';
  const table: PlayTable = {
    id: 'x', host_id: 'me', game: 'burro', access: 'friends', origin: 'table', status: over ? 'finished' : 'playing', from_chat: true, version: 1, people: phase === 'more' ? [...people, MORE[4]] : people, requests: [],
    match: { view, turn: over ? undefined : turn, turn_started_at: at(-8000), turn_deadline: at(17000), over, winner: over ? order[0] : undefined, reason: over ? 'win' : undefined },
    can_run: true, media_open: false, min_players: 2, max_players: 6, options: { hand: 6 }, now: at(0),
  };
  return (
    <View style={{ flex: 1, paddingTop: top, paddingBottom: bottom + Spacing.md }}>
      <TableMain table={table} me="me" media={{}} skew={0} reactions={[]} width={w} space={h - top - bottom - foot - Spacing.md} wide={w >= 900} onMove={async () => false} />
      <View style={styles.foot} onLayout={(e) => setFoot(e.nativeEvent.layout.height)}>
        {over ? (
          <>
            <ResultCard table={table} me="me" />
            <GameRow value="burro" onChange={() => {}} />
            <GameOptions table={table} me="me" host onFail={() => {}} />
            <TableButton tone="main" label={t('play.again')} onPress={() => {}} />
          </>
        ) : null}
      </View>
    </View>
  );
}

/** Sueca: my turn in each of its ways, the count of a hand, someone away, watching, the room before it, and how a match ends. */
function AtSueca({ place, over, phase, cards, w, h, top, bottom }: { place: boolean; over: boolean; phase: string; cards: number; w: number; h: number; top: number; bottom: number }) {
  const [now] = useState(() => Date.now());
  const [foot, setFoot] = useState(0);
  const at = (ms: number) => new Date(now + ms).toISOString();
  const people = [ME, NELO, TETA, DOMINGAS].map((p, seat) => ({ ...p, seat }));
  const me = phase === 'watch' ? 'z' : 'me';
  const c = (suit: FrenchCard['suit'], rank: number): FrenchCard => ({ id: 'hdsc'.indexOf(suit) * 13 + rank - 1, suit, rank });
  const all = [c('h', 14), c('h', 7), c('h', 5), c('s', 13), c('s', 4), c('d', 7), c('d', 12), c('d', 2), c('c', 11), c('c', 6)];
  const count = ['won', 'tie', 'shown', 'lost'].includes(phase);
  const lobby = phase === 'lobby' || phase === 'waiting';
  const trick = phase === 'lead' || phase === 'deal' || count || over ? [] : [c(phase === 'any' ? 's' : 'h', 13), c(phase === 'any' ? 's' : 'h', 3), c(phase === 'any' ? 's' : 'h', 11)].map((card, i) => ({ by: people[i + 1].user_id, card }));
  const hand = count || over || me === 'z' ? [] : all.filter((x) => phase !== 'any' || x.suit !== 's').slice(0, cards);
  const suit = trick[0]?.card.suit;
  const follows = hand.filter((x) => x.suit === suit);
  const turn = ['theirs', 'watch', 'away'].includes(phase) ? 'n' : 'me';
  const won: SuecaHand = { points: [74, 46], tricks: [6, 4], pair: 0, games: 1 };
  const result: SuecaHand =
    phase === 'tie' ? { points: [60, 60], tricks: [5, 5], pair: -1, games: 0 }
    : phase === 'lost' ? { points: [0, 120], tricks: [0, 10], pair: 1, games: 4 }
    : phase === 'shown' ? { ...won, points: [97, 23], games: 2, shown: { by: 'n', cards: [c('h', 14), c('s', 14), c('s', 7), c('s', 13)] } }
    : won;
  const lose: SuecaHand = { points: [41, 79], tricks: [4, 6], pair: 1, games: 1 };
  const view: SuecaView = {
    seats: people.map((p) => ({ user_id: p.user_id, cards: hand.length, away: (phase === 'away' && p.user_id === 'me') || (phase === 'follow' && p.user_id === 'd') })),
    hand, phase: over ? 'over' : count ? 'count' : lobby ? 'wait' : 'play', ply: 12, dealer: 'n', trump: 's', trump_card: c('s', 6), trick, playable: turn === 'me' ? (follows.length ? follows : hand).map((x) => x.id) : [],
    can_next: count, can_back: phase === 'away', points: over || count ? result.points : [38, 21], tricks: [3, 2], games: over ? (phase === 'lost' ? [1, 4] : [4, 1]) : [2, 1], target: 4, stake: phase === 'tie' || phase === 'lead' ? 2 : 1,
    result: count || over ? result : undefined, played: over ? [won, lose, { points: [60, 60], tricks: [5, 5], pair: -1, games: 0 }, { ...won, points: [68, 52], games: 2 }, won] : [won, lose], event: { seq: 12, kind: phase === 'deal' ? 'deal' : 'play', by: 'n' },
  };
  const table: PlayTable = {
    id: 'x', host_id: 'me', game: 'sueca', access: 'friends', origin: 'table', status: lobby ? 'lobby' : over ? 'finished' : 'playing', from_chat: true, version: 1, people: phase === 'waiting' ? people.slice(0, 3) : people, requests: [],
    match: phase === 'lobby' ? undefined : { view, turn: over || count || lobby ? undefined : turn, turn_started_at: at(-8000), turn_deadline: at(22000), over, winner: over ? (phase === 'lost' ? 'n' : 'me') : undefined, winners: over ? (phase === 'lost' ? ['n', 'd'] : ['me', 't']) : undefined, reason: over ? 'win' : undefined },
    can_run: true, media_open: false, min_players: 4, max_players: 4, options: { short: false, points: true }, now: at(0),
  };
  // In a call or a live: the same table, in the room it has there.
  if (place) return <PlaceTable place={{ kind: 'live', id: 'x', canRun: true, canSit: true, table: { ...table, origin: 'live' }, page: null, standing: false, skew: 0, reactions: [] }} me={me} media={{}} room={null} />;
  return (
    <View style={{ flex: 1, paddingTop: top, paddingBottom: bottom + Spacing.md }}>
      <TableMain table={table} me={me} media={{}} skew={0} reactions={[]} width={w} space={h - top - bottom - foot - Spacing.md} wide={w >= 900} onMove={async () => false} />
      <View style={styles.foot} onLayout={(e) => setFoot(e.nativeEvent.layout.height)}>
        {over || lobby ? (
          <>
            <ResultCard table={table} me={me} />
            <GameRow value="sueca" onChange={() => {}} />
            <GameOptions table={table} me={me} host onFail={() => {}} />
            {phase === 'waiting' ? null : <TableButton tone="main" label={over ? t('play.again') : t('play.start', { game: t('play.game_sueca') })} onPress={() => {}} />}
          </>
        ) : null}
      </View>
    </View>
  );
}

/** Ludo: the die to throw, pieces to choose from, someone else's turn, a crowded square, someone gone, watching, the room before it, and the end. */
function AtLudo({ place, over, n, phase, w, h, top, bottom }: { place: boolean; over: boolean; n: number; phase: string; w: number; h: number; top: number; bottom: number }) {
  const [now] = useState(() => Date.now());
  const [foot, setFoot] = useState(0);
  const at = (ms: number) => new Date(now + ms).toISOString();
  const people = [ME, NELO, TETA, DOMINGAS].slice(0, n).map((p, seat) => ({ ...p, seat }));
  const me = phase === 'watch' ? 'z' : 'me';
  const lobby = phase === 'lobby';
  const start = phase === 'start';
  const pieces = start ? people.map(() => [-1, -1, -1, -1]) : phase === 'crowd' ? [[8, 21, 21, 34], [47, 8, 8, 53], [47, 34, -1, 56], [47, 21, 56, 56]] : [[-1, 3, 17, 56], [-1, -1, 9, 52], [22, 22, -1, 56], [-1, 30, 41, -1]];
  const turn = ['theirs', 'watch', 'gone'].includes(phase) ? 'n' : 'me';
  const choose = phase === 'choose' || phase === 'crowd';
  const view: LudoView = {
    seats: people.map((p, i) => ({
      user_id: p.user_id, color: n === 2 ? i * 2 : i, pieces: over && !i ? [56, 56, 56, 56] : phase === 'gone' && i === 1 ? [-1, -1, -1, -1] : pieces[i],
      place: over && !i ? 1 : phase === 'placed' && i === 1 ? 1 : 0, gone: phase === 'gone' && i === 1,
    })),
    phase: over ? 'over' : choose ? 'move' : 'roll', ply: 12, die: choose ? (phase === 'crowd' ? 5 : 6) : undefined, can_roll: turn === 'me' && !choose && !over, movable: choose ? [0, 1, 2] : [], blocks: true,
    event: start ? { seq: 1, kind: 'start', from: 0, to: 0 } : choose ? { seq: 12, kind: 'roll', by: 'me', die: 6, from: 0, to: 0 } : { seq: 12, kind: 'roll', by: 't', die: 4, piece: 0, from: 18, to: 22, sent: [{ by: 'me', piece: 0, from: 48 }], again: false },
    standings: over ? people.map((p) => p.user_id) : undefined,
  };
  const table: PlayTable = {
    id: 'x', host_id: 'me', game: 'ludo', access: 'friends', origin: 'table', status: lobby ? 'lobby' : over ? 'finished' : 'playing', from_chat: true, version: 1, people, requests: [],
    match: lobby ? undefined : { view, turn: over ? undefined : phase === 'gone' ? 't' : turn, turn_started_at: at(-6000), turn_deadline: at(14000), over, winner: over ? 'me' : undefined, reason: over ? 'win' : undefined },
    can_run: true, media_open: false, min_players: 2, max_players: 4, options: { short: false, blocks: true }, now: at(0),
  };
  if (place) return <PlaceTable place={{ kind: 'live', id: 'x', canRun: true, canSit: true, table: { ...table, origin: 'live' }, page: null, standing: false, skew: 0, reactions: [] }} me={me} media={{}} room={null} />;
  return (
    <View style={{ flex: 1, paddingTop: top, paddingBottom: bottom + Spacing.md }}>
      <TableMain table={table} me={me} media={{}} skew={0} reactions={[]} width={w} space={h - top - bottom - foot - Spacing.md} wide={w >= 900} onMove={async () => false} />
      <View style={styles.foot} onLayout={(e) => setFoot(e.nativeEvent.layout.height)}>
        {over || lobby ? (
          <>
            <ResultCard table={table} me={me} />
            <GameRow value="ludo" onChange={() => {}} />
            <GameOptions table={table} me={me} host onFail={() => {}} />
            <TableButton tone="main" label={over ? t('play.again') : t('play.start', { game: t('play.game_ludo') })} onPress={() => {}} />
          </>
        ) : null}
      </View>
    </View>
  );
}

/** Não te irrites: two dice to throw or to choose from, a bonus, and `play`, a turn that happens a second after it opens. */
function AtIrrites({ over, n, phase, w, h, top, bottom }: { over: boolean; n: number; phase: string; w: number; h: number; top: number; bottom: number }) {
  const [now] = useState(() => Date.now());
  const [foot, setFoot] = useState(0);
  const [seq, setSeq] = useState(12);
  useEffect(() => {
    if (phase !== 'play') return;
    const id = setTimeout(() => setSeq(13), 1000);
    return () => clearTimeout(id);
  }, [phase]);
  const at = (ms: number) => new Date(now + ms).toISOString();
  const people = [ME, NELO, TETA, DOMINGAS].slice(0, n).map((p, seat) => ({ ...p, seat }));
  const later = seq === 13;
  const choose = phase === 'choose' || phase === 'bonus';
  const start = phase === 'start';
  const pieces = start ? people.map(() => [-1, -1, -1]) : [later ? [12, 42, -1] : [6, 20, -1], later ? [-1, 9, 53] : [-1, 9, 53], [22, 22, 56], [-1, 30, 41]];
  if (!start && !later) pieces[1][0] = n === 2 ? 38 : 25;
  const view: IrritesView = {
    seats: people.map((p, i) => ({ user_id: p.user_id, color: n === 2 ? i * 2 : i, pieces: over && !i ? [56, 56, 56] : pieces[i], place: over && !i ? 1 : 0, gone: false })),
    phase: over ? 'over' : choose ? 'move' : 'roll', ply: seq, throw: later ? 1 : 2, dice: start ? [] : [6, 2], left: choose ? [6, 2] : [], bonus: phase === 'bonus' ? 20 : 0,
    can_roll: !choose && !over && phase !== 'theirs',
    moves: phase === 'bonus' ? [{ piece: 0, n: 20, from: 6, to: 26 }, { piece: 1, n: 20, from: 20, to: 40 }] : choose ? [{ piece: 0, n: 6, from: 6, to: 12, sent: [{ by: 'n', piece: 0, from: 38 }] }, { piece: 1, n: 6, from: 20, to: 26 }, { piece: 2, n: 6, from: -1, to: 0 }, { piece: 0, n: 2, from: 6, to: 8 }, { piece: 1, n: 2, from: 20, to: 22 }] : [],
    event: later
      ? { seq, kind: 'roll', by: 'me', dice: [6, 2], again: 1, steps: [{ piece: 0, n: 6, from: 6, to: 12, sent: [{ by: 'n', piece: 0, from: 38 }] }, { piece: 1, n: 20, from: 20, to: 40, bonus: true }, { piece: 1, n: 2, from: 40, to: 42 }] }
      : { seq, kind: start ? 'start' : 'roll', by: 'me', dice: start ? undefined : [6, 2] },
    standings: over ? people.map((p) => p.user_id) : undefined,
  };
  const table: PlayTable = {
    id: 'x', host_id: 'me', game: 'irrites', access: 'friends', origin: 'table', status: over ? 'finished' : 'playing', from_chat: true, version: 1, people, requests: [],
    match: { view, turn: over ? undefined : phase === 'theirs' ? 'n' : 'me', turn_started_at: at(-6000), turn_deadline: at(14000), over, winner: over ? 'me' : undefined, reason: over ? 'win' : undefined },
    can_run: true, media_open: false, min_players: 2, max_players: 4, now: at(0),
  };
  return (
    <View style={{ flex: 1, paddingTop: top, paddingBottom: bottom + Spacing.md }}>
      <TableMain table={table} me="me" media={{}} skew={0} reactions={[]} width={w} space={h - top - bottom - foot - Spacing.md} wide={w >= 900} onMove={async () => false} />
      <View style={styles.foot} onLayout={(e) => setFoot(e.nativeEvent.layout.height)}>{over ? <ResultCard table={table} me="me" /> : null}</View>
    </View>
  );
}

/** Names and art on their own, in the sizes they are used at. */
function Names() {
  const c = useTable();
  return (
    <ScrollView contentContainerStyle={styles.names}>
      {GAMES.map((id) => (
        <View key={id} style={[styles.marks, { backgroundColor: c.tile }]}>
          <GameTile bare game={id} height={148} line={t(foldLineKey(id))} style={{ flex: 1 }} />
          <GameMark game={id} size={76} />
          <GameMark game={id} size={38} />
          <GameMark game={id} size={30} />
        </View>
      ))}
    </ScrollView>
  );
}

/** Every theme the app ships, light, dark and true black. */
function Themes() {
  return (
    <ScrollView contentContainerStyle={styles.grid}>
      {THEME_PACKS.flatMap((p) =>
        [['light', false], ['dark', false], ['black', true]].map(([side, black]) => (
          <TablePreview key={`${p.id} ${side}`} value={themeOf(p.id, side !== 'light', black === true)}>
            <ThemeTile name={`${p.id} ${side}`} />
          </TablePreview>
        )),
      )}
    </ScrollView>
  );
}

function ThemeTile({ name }: { name: string }) {
  const c = useTable();
  return (
    <View style={[styles.tile, { backgroundColor: c.ground, borderColor: c.line }]}>
      <Text style={[Typography.micro, { color: c.text }]} numberOfLines={1}>{name}</Text>
      <View style={[styles.themePage, { backgroundColor: c.page }]}>
        {GAMES.map((id) => (
          <View key={id} style={[styles.small, { backgroundColor: c.tile }]}>
            <GameMark game={id} size={26} />
          </View>
        ))}
      </View>
      <View style={[styles.tileButton, { backgroundColor: c.main }]}>
        <Text style={[Typography.label, { color: c.mainInk }]}>{t('play.close_games')}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { overflow: 'hidden' },
  scenes: { position: 'absolute', left: 0, right: 0, flexGrow: 0 },
  sceneRow: { gap: Spacing.sm, paddingHorizontal: Spacing.lg },
  scene: { minHeight: 44, paddingHorizontal: Spacing.md, borderRadius: Radii.pill, justifyContent: 'center' },
  header: { paddingHorizontal: Spacing.lg, justifyContent: 'flex-end', paddingBottom: Spacing.md, borderBottomWidth: StyleSheet.hairlineWidth },
  thread: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end', gap: Spacing.sm, padding: Spacing.md, paddingBottom: 96 },
  bubble: { alignSelf: 'flex-start', paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: Radii.lg },
  mine: { alignSelf: 'flex-end' },
  area: { position: 'absolute', left: 0 },
  call: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end' },
  camera: { backgroundColor: CameraColors.stage },
  cards: { gap: Spacing.md, padding: Spacing.md, alignItems: 'flex-start' },
  foot: { paddingHorizontal: Spacing.md, gap: Spacing.sm, width: '100%', maxWidth: 640, alignSelf: 'center' },
  names: { gap: Spacing.sm, padding: Spacing.sm },
  marks: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.md, borderRadius: Radii.xl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, padding: Spacing.sm },
  tile: { width: 300, padding: Spacing.md, gap: Spacing.sm, borderWidth: 1, borderRadius: Radii.lg },
  themePage: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, padding: 6, borderRadius: Radii.md },
  small: { width: 82, height: 48, borderRadius: Radii.md, alignItems: 'center', justifyContent: 'center' },
  tileButton: { alignSelf: 'flex-start', paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs, borderRadius: Radii.pill },
});
