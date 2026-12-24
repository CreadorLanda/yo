import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PulledCloth, useCloth } from '@/components/play/cloth';
import { ClothGround } from '@/components/play/cloth-ground';
import { GameArt, GameMark } from '@/components/play/game-art';
import { GameName } from '@/components/play/game-name';
import { GamesList } from '@/components/play/games-list';
import { TablePreview, useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { GameId, PlayCard, PlayPerson } from '@/data/api/play';
import { smooth } from '@/data/cloth-shape';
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
 */

const SCENES = ['corner', 'list', 'waiting', 'lacking', 'call', 'names', 'themes'] as const;
type Scene = (typeof SCENES)[number];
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
        {scene === 'names' ? <Names /> : <Hung key={scene} scene={scene} w={w} h={h} top={top} bottom={bottom} />}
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

/** The list over a chat, or over a call. */
function Hung({ scene, w, h, top, bottom }: { scene: Scene; w: number; h: number; top: number; bottom: number }) {
  const c = useTable();
  const up = scene === 'call';
  const from = up ? 0 : top + HEADER;
  const area = h - from;
  const cloth = useCloth({
    w,
    h: area,
    rest: up ? { ax: w / 2, ay: -46, m: 1.1 } : { ax: w - 63, ay: 66, m: 1.1 },
    up,
    onOpen: () => {},
    onClose: () => {},
  });
  const { show } = cloth;
  useEffect(() => {
    if (scene !== 'corner') show();
    // Once: afterwards it is pulled and put away by hand.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const folds = foldsFor({
    people: scene === 'lacking' ? 1 : 6,
    me: 'me',
    truths: true,
    tables: scene === 'waiting' ? [table('maka', [NELO, TETA]), table('chess', [DOMINGAS]), table('checkers', [TETA, NELO], 'playing')] : [],
  });
  const label = useAnimatedStyle(() => ({
    opacity: up ? 0 : 1 - smooth(cloth.progress.value * 5),
    transform: [{ translateX: cloth.hem.value.ax - 60 }, { translateY: cloth.hem.value.ay - 57 }],
  }));
  return (
    <>
      <View style={[styles.header, { height: from || HEADER, borderColor: c.line }]}>
        <Text style={[Typography.h3, { color: c.text }]}>{up ? '04:12' : 'Malta do Kilamba'}</Text>
      </View>
      {up ? (
        <Pressable accessibilityRole="button" onPress={cloth.show} style={[styles.button, { backgroundColor: c.main, bottom: bottom + 14 }]}>
          <Text style={[Typography.micro, { color: c.mainInk }]}>{t('play.games')}</Text>
        </Pressable>
      ) : null}
      <View style={[styles.area, { top: from, width: w, height: area }]} pointerEvents="box-none">
        <PulledCloth cloth={cloth} w={w} h={area} up={up}>
          <GamesList folds={folds} w={w} h={area} place={up ? 'call' : 'chat'} safeTop={up ? top : 0} safeBottom={bottom} busy={null} onPick={cloth.hide} cloth={cloth} />
        </PulledCloth>
        <Animated.View pointerEvents="none" style={[styles.label, label]}>
          <Text style={[Typography.label, { color: c.mainInk }]}>{t('play.games')}</Text>
        </Animated.View>
        {up || cloth.open ? null : (
          <GestureDetector gesture={cloth.corner}>
            <Pressable accessibilityRole="button" accessibilityLabel={t('play.open_games')} onPress={() => cloth.press(true)} style={styles.corner} />
          </GestureDetector>
        )}
      </View>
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
  area: { position: 'absolute', left: 0 },
  label: { position: 'absolute', left: 0, top: 0, width: 120, alignItems: 'center' },
  corner: { position: 'absolute', right: 0, top: 0, width: 126, height: 70 },
  button: { position: 'absolute', alignSelf: 'center', width: 62, height: 58, borderRadius: Radii.lg, alignItems: 'center', justifyContent: 'center' },
  names: { gap: Spacing.sm, padding: Spacing.sm },
  patch: { overflow: 'hidden' },
  wide: { padding: Spacing.lg, paddingTop: 26, gap: Spacing.sm },
  marks: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: Spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, padding: Spacing.sm },
  tile: { width: 300, padding: Spacing.md, gap: Spacing.sm, borderWidth: 1, borderRadius: Radii.lg },
  small: { width: 84, height: 48, paddingTop: 18, paddingHorizontal: Spacing.xs },
  tileButton: { alignSelf: 'flex-start', paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs, borderRadius: Radii.pill },
});
