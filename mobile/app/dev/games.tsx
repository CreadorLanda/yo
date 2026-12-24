import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ControlDock, RoundControl } from '@/components/call/call-ui';
import { LiveGround } from '@/components/live/live-parts';
import { ClothGround } from '@/components/play/cloth-ground';
import { GameArt, GameMark } from '@/components/play/game-art';
import { GameName } from '@/components/play/game-name';
import { GamesButton, GamesFromBelow } from '@/components/play/games-button';
import { GamesCorner, RECEDES, type GamesCornerHandle } from '@/components/play/games-corner';
import { TablePreview, useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import type { GameId, PlayCard, PlayPerson } from '@/data/api/play';
import { dockSizes } from '@/data/call-grid';
import type { CornerForm } from '@/data/games-door';
import { foldsFor } from '@/data/play-list';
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
 */

const SCENES = ['corner', 'list', 'waiting', 'lacking', 'button', 'call', 'names', 'themes'] as const;
type Scene = (typeof SCENES)[number];
const FORMS: readonly CornerForm[] = ['full', 'small', 'tucked', 'gone'];
const GAMES: readonly ClothId[] = ['maka', 'chess', 'checkers', 'connect4', 'truths'];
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
    tables: scene === 'waiting' ? [table('maka', [NELO, TETA]), table('chess', [DOMINGAS]), table('checkers', [TETA, NELO], 'playing')] : [],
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
            <GameArt game={id} size={132} />
            <GameArt game={id} size={76} />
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
  names: { gap: Spacing.sm, padding: Spacing.sm },
  patch: { overflow: 'hidden' },
  wide: { padding: Spacing.lg, paddingTop: 26, gap: Spacing.sm },
  marks: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: Spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, padding: Spacing.sm },
  tile: { width: 300, padding: Spacing.md, gap: Spacing.sm, borderWidth: 1, borderRadius: Radii.lg },
  small: { width: 84, height: 48, paddingTop: 18, paddingHorizontal: Spacing.xs },
  tileButton: { alignSelf: 'flex-start', paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs, borderRadius: Radii.pill },
});
