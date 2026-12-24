import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ControlDock, RoundControl } from '@/components/call/call-ui';
import { LiveGround } from '@/components/live/live-parts';
import { TableButton } from '@/components/play/bits';
import { ClothCard } from '@/components/play/cloth-card';
import { ClothGround } from '@/components/play/cloth-ground';
import { GameMark } from '@/components/play/game-art';
import { GameName } from '@/components/play/game-name';
import { GamesButton, GamesFromBelow } from '@/components/play/games-button';
import { GamesCorner, RECEDES, type GamesCornerHandle } from '@/components/play/games-corner';
import { GameRow, ResultCard, TableMain } from '@/components/play/table-view';
import { TablePreview, useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import type { GameId, PlayCard, PlayMatch, PlayPerson, PlayTable } from '@/data/api/play';
import { dockSizes } from '@/data/call-grid';
import type { CornerForm } from '@/data/games-door';
import { foldsFor } from '@/data/play-list';
import { MAKA, readGameId } from '@/data/play-model';
import { tableColors, type ClothId } from '@/data/play-theme';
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
 */

const SCENES = ['corner', 'list', 'waiting', 'lacking', 'button', 'call', 'card', 'table', 'over', 'names', 'themes'] as const;
type Scene = (typeof SCENES)[number];
const FORMS: readonly CornerForm[] = ['full', 'small', 'tucked', 'gone'];
const GAMES: readonly ClothId[] = [MAKA, 'bowling', 'chess', 'checkers', 'connect4', 'truths'];
const HEADER = 80;

const person = (id: string, name: string): PlayPerson => ({
  user_id: id, name, username: name.toLowerCase(), avatar: '', seat: 0, wins: 0, media_ok: true, ready: false, friend: true,
});
const NELO = person('n', 'Nelo');
const TETA = person('t', 'Teta');
const DOMINGAS = person('d', 'Domingas');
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
        ) : scene === 'table' || scene === 'over' ? (
          <AtTable key={`${scene} ${q.game}`} over={scene === 'over'} game={readGameId(q.game) ?? MAKA} w={w} h={h} top={top} bottom={bottom} />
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
    truths: true,
    bowling: true,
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
        truths
        place="call"
        onPick={() => setPicking(false)}
        onClose={() => setPicking(false)}
      />
    </>
  );
}

/** What a chat and a story show of a table: empty, waiting, playing, and with no way in. */
function Cards({ w, top }: { w: number; top: number }) {
  const at = (count: number, max: number) => t('play.at_table', { count, max });
  const card = (game: GameId, people: PlayPerson[], line: string, label: string, more: object = {}) => (
    <ClothCard key={`${game} ${label}`} game={game} people={people} line={line} label={label} name={`${game}. ${line}`} width={Math.min(236, w * 0.62)} onPress={() => {}} {...more} />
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
function AtTable({ game, over, w, h, top, bottom }: { game: GameId; over: boolean; w: number; h: number; top: number; bottom: number }) {
  const [now] = useState(() => Date.now());
  const [foot, setFoot] = useState(0);
  const at = (ms: number) => new Date(now + ms).toISOString();
  const people = game === MAKA ? [ME, NELO, TETA].map((p, seat) => ({ ...p, seat })) : [ME, NELO];
  const duel = { players: ['me', 'n'] as [string, string], bank_ms: [512000, 377000] as [number, number], side: 0, draw_by: -1, plies: 12 };
  const view: PlayMatch['view'] =
    game === MAKA
      ? {
          seats: [{ user_id: 'me', cards: 6, called: false }, { user_id: 'n', cards: 1, called: true }, { user_id: 't', cards: 4, called: false }],
          hand: HAND.map(([color, value], id) => ({ id, color, value })), playable: [0, 1, 4], can_draw: true, can_pass: false, can_call: true, exposed: '',
          top: { id: 40, color: 'r', value: '9' }, color: 'r', dir: 1, deck_size: 61, event: { seq: 4, kind: 'play', by: 't', card: { id: 40, color: 'r', value: '9' } },
        }
      : game === 'chess'
        ? { ...duel, board: 'r.bqkb.r.pppp...p.n..n.p...Np.....B.P.....N..P..PPPP..PPR.BQK..R'.padEnd(64, '.').slice(0, 64), last: [62, 45], check: false, legal: {}, moves: [], taken: 'pP' }
        : game === 'checkers'
          ? { ...duel, board: '.b.b.b.bb.b.b.b..b.b.b.b................w.w.w.w..w.w.w.ww.w.w.w.', last_path: [], last_taken: [], legal: [] }
          : { ...duel, board: '...................0......10.....0110..'.padEnd(42, '.').slice(0, 42), last: 33, legal: [0, 1, 2, 3, 4, 5, 6] };
  const table: PlayTable = {
    id: 'x', host_id: 'me', game, access: 'friends', origin: 'table', status: over ? 'finished' : 'playing', from_chat: true, version: 1, people, requests: [],
    match: { view, turn: 'me', turn_started_at: at(-8000), turn_deadline: at(17000), over, winner: over ? 'me' : undefined, reason: over ? (game === 'chess' ? 'checkmate' : 'win') : undefined },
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

const Patch = ({ id, style, children }: { id: ClothId; style: object; children: ReactNode }) => {
  const c = useTable().cloth[id];
  return (
    <View style={[styles.patch, style]}>
      <ClothGround cloth={c} />
      {children}
    </View>
  );
};

/** Names and art on their own, in the sizes they are used at. */
function Names() {
  const c = useTable();
  return (
    <ScrollView contentContainerStyle={styles.names}>
      {GAMES.map((id) => (
        <Patch key={id} id={id} style={styles.wide}>
          <GameName id={id} size={34} color={c.cloth[id].ink} />
          <View style={styles.marks}>
            <GameMark game={id} size={76} />
            <GameMark game={id} size={38} />
            <GameMark game={id} size={30} />
          </View>
        </Patch>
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
      <View style={styles.marks}>
        {GAMES.map((id) => (
          <Patch key={id} id={id} style={styles.small}>
            <GameName id={id} size={13} color={c.cloth[id].ink} />
          </Patch>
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
  patch: { overflow: 'hidden' },
  wide: { padding: Spacing.lg, paddingTop: 26, gap: Spacing.sm },
  marks: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: Spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, padding: Spacing.sm },
  tile: { width: 300, padding: Spacing.md, gap: Spacing.sm, borderWidth: 1, borderRadius: Radii.lg },
  small: { width: 84, height: 48, paddingTop: 18, paddingHorizontal: Spacing.xs },
  tileButton: { alignSelf: 'flex-start', paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs, borderRadius: Radii.pill },
});
