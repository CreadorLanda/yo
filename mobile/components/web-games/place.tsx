import Ionicons from '@expo/vector-icons/Ionicons';
import type { Room } from 'livekit-client';
import { useEffect, useMemo, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';

import { GameLoading } from '@/components/play/game-loading';
import { TableButton } from '@/components/play/bits';
import { playError } from '@/components/play/consent';
import { FaceTile } from '@/components/play/face-tile';
import { useTable } from '@/components/play/table-theme';
import { CoverPiece } from '@/components/web-games/cover';
import { WebGameFrame } from '@/components/web-games/frame';
import { useGameLine, type Others } from '@/components/web-games/use-game-line';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { WebTable } from '@/data/api/play';
import { installed } from '@/data/creations/installed';
import { isHouse } from '@/data/creations/model';
import { appAlert } from '@/data/dialog-store';
import type { FaceMedia } from '@/data/play-media';
import { changeRival, closePlace, openedHere, rivalsOf, sitAtPlace, standAtPlace, type PlaceGame } from '@/data/play-place';
import { showToast } from '@/data/toast-store';
import { restWebTable, startWebTable, updateWebTable, useAtWebTable } from '@/data/web-games/at-table';
import type { WebGame } from '@/data/web-games/model';
import { loadWebGames } from '@/data/web-games/store';
import { gameOfTable } from '@/data/web-games/table-game';
import { freeSeat, peopleAt, type Someone } from '@/data/web-games/table-look';
import { useSize } from '@/hooks/use-size';
import { t } from '@/i18n';

const BAR = 44;
const GAP = 6;
/** The line that says that a live is public. */
const SAYS = 20;
const fail = (e: unknown) => showToast(playError(e), 'error');
/** Everybody is there already, and it is with them. */
const HERE: Others = { waiting: true, join: async () => true, invite: async () => false };

type Props = {
  place: PlaceGame;
  table: WebTable;
  me: string;
  media: Record<string, FaceMedia>;
  /** The call's or the live's own, which carries the moves. */
  room: Room | null | undefined;
  leastFaces?: number;
  onMyFace?: () => void;
};

/**
 * A game that runs in a page, inside a call or a live: who plays, and the game.
 * Everybody runs the same page. Whoever has no seat only watches, and their
 * phone draws what the others do.
 */
export function WebPlace({ place, table, me, media, room, leastFaces = 76, onMyFace }: Props) {
  const c = useTable();
  const { size, ref, onLayout } = useSize();
  const { look } = useAtWebTable();
  const { id, web } = table;
  const [game, setGame] = useState<WebGame | null>(null);
  // One of a creator is for each person to say yes to, and not in the middle of a call without being asked.
  const [asks, setAsks] = useState(() => !isHouse(web.id) && !installed(web.id));
  useEffect(() => {
    if (asks) return;
    let here = true;
    void gameOfTable({ id: web.id, build: web.build, name: web.name, seats: web.seats, channel: web.channel, by: web.by }).then((g) => {
      if (!here) return;
      setGame(g);
      // It did not come to that. The way in stays, for whoever thinks again.
      if (!g && !isHouse(web.id)) setAsks(true);
    });
    return () => {
      here = false;
    };
  }, [asks, web.id, web.build, web.name, web.seats, web.channel, web.by]);

  // What there is of the table comes with every change of it. What carries the moves is there once.
  const [first] = useState(table);
  useEffect(() => {
    if (!room) return;
    startWebTable(first, { opened: openedHere(first.id), room });
    return () => restWebTable(first.id);
  }, [first, room]);
  useEffect(() => updateWebTable(table), [table]);

  const people = useMemo(() => peopleAt(table, me, look.stage === 'in' ? look.here : undefined), [table, me, look]);
  const mine = people.find((p) => p.mine);
  const plays = mine?.seat !== null && !!mine;
  const alone = people.length <= (mine ? 1 : 0);
  const close = () => {
    const end = () => void closePlace(place).catch(fail);
    if (alone) return end();
    appAlert(t('play.close_title'), t('play.close_body'), [
      { text: t('play.stay'), style: 'cancel' },
      ...(plays ? [{ text: t('play.just_me'), onPress: () => void standAtPlace(place).catch(fail) }] : []),
      { text: t('play.close_all'), style: 'destructive' as const, onPress: end },
    ]);
  };
  const face = Math.min(leastFaces, 110);
  const rivals = rivalsOf(place);
  return (
    <View style={styles.fill} ref={ref} onLayout={onLayout}>
      <View style={styles.bar}>
        <View style={styles.name}>
          <Text style={[Typography.h2, { color: c.text }]} numberOfLines={1} accessibilityRole="header">{web.name}</Text>
          {plays ? null : <Text style={[Typography.caption, { color: c.soft }]}>{t('play.watching')}</Text>}
        </View>
        {place.canSit && !plays && freeSeat(table) && (!table.players?.length || table.players.includes(me)) ? <TableButton small tone="main" label={t('webgames.take_seat')} onPress={() => void sitAtPlace(place).catch(fail)} /> : null}
        {plays && !place.canRun ? <TableButton small label={t('webgames.only_watch')} onPress={() => void standAtPlace(place).catch(fail)} /> : null}
        {rivals.length ? (
          <Pressable onPress={() => void changeRival(place, rivals).catch(fail)} hitSlop={6} style={({ pressed }) => [styles.close, { backgroundColor: c.pane }, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={t('play.rival_change')}>
            <Ionicons name="swap-horizontal" size={20} color={c.text} />
          </Pressable>
        ) : null}
        {place.canRun ? (
          <Pressable onPress={close} hitSlop={6} style={({ pressed }) => [styles.close, { backgroundColor: c.pane }, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={t('play.close_game')}>
            <Ionicons name="close" size={20} color={c.text} />
          </Pressable>
        ) : null}
      </View>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.faces}>
          {people.map((p) => (
            <FaceTile
              key={p.person.user_id}
              person={p.person}
              me={p.mine}
              face={media[p.person.user_id]}
              w={Math.round(face * 1.05)}
              h={face}
              skew={0}
              note={noteOf(p)}
              onPress={p.mine ? onMyFace : undefined}
            />
          ))}
        </ScrollView>
      </View>
      {place.kind === 'live' ? <Text style={[Typography.caption, styles.says, { color: c.soft }]} numberOfLines={1} adjustsFontSizeToFit>{t('webgames.live_open')}</Text> : null}
      <View style={[styles.game, { backgroundColor: c.pane }]}>
        {game && room ? (
          <Playing key={id} game={game} chatId={place.kind === 'call' ? place.id : undefined} w={size.w - 2 * Spacing.sm} h={size.h - BAR - face - 2 * GAP - (place.kind === 'live' ? SAYS : 0)} />
        ) : asks ? (
          <View style={styles.middle}>
            <Text style={[Typography.callout, styles.center, { color: c.soft }]}>{t('webgames.place_asks', { name: web.name })}</Text>
            <TableButton tone="main" label={t('webgames.place_open', { name: web.name })} onPress={() => setAsks(false)} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

const noteOf = (p: Someone) => (p.seat === null ? t('webgames.watches') : p.here ? undefined : t('webgames.no_net'));

function Playing({ game, chatId, w, h }: { game: WebGame; chatId?: string; w: number; h: number }) {
  const c = useTable();
  const active = useInFront();
  const line = useGameLine({
    game,
    insets: [0, 0, 0, 0],
    stopped: !active,
    chatId,
    canSend: false,
    others: HERE,
    // It is everybody's, and the way out is over it.
    onExit: () => {},
    renew: () => loadWebGames({ now: true }),
  });
  return (
    <>
      {line.open ? <WebGameFrame key={line.round} ref={line.frame} game={game} hello={line.hello} onSaid={line.said} onGone={line.lost} /> : null}
      {line.painted && !line.trouble ? null : (
        <Animated.View exiting={FadeOut.duration(240)} style={StyleSheet.absoluteFill}>
          {w > 0 && h > 0 ? <CoverPiece game={game} line={game.line} w={w} h={h} cut={0.2} /> : null}
          {line.trouble ? null : <GameLoading name={game.name} bottom={Spacing.lg} />}
          {line.trouble ? (
            <View style={[styles.trouble, { backgroundColor: c.sheet }]}>
              <Text style={[Typography.callout, styles.center, { color: c.text }]}>{t(`webgames.${line.trouble}_body`, { name: game.name })}</Text>
              <TableButton small tone="main" label={t('webgames.again')} onPress={line.again} />
            </View>
          ) : null}
        </Animated.View>
      )}
    </>
  );
}

function useInFront(): boolean {
  const [active, setActive] = useState(() => AppState.currentState !== 'background');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);
  return active;
}

const styles = StyleSheet.create({
  fill: { flex: 1, width: '100%', overflow: 'hidden' },
  bar: { height: BAR, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.md },
  name: { flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: Spacing.sm, paddingLeft: Spacing.xs },
  close: { width: 36, height: 36, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
  faces: { flexGrow: 1, justifyContent: 'center', gap: GAP, paddingHorizontal: Spacing.sm, paddingBottom: GAP },
  says: { height: SAYS, textAlign: 'center', paddingHorizontal: Spacing.md },
  game: { flex: 1, marginHorizontal: Spacing.sm, marginBottom: GAP, borderRadius: Radii.xl, overflow: 'hidden' },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.xl },
  center: { textAlign: 'center' },
  trouble: { position: 'absolute', left: Spacing.md, right: Spacing.md, bottom: Spacing.md, borderRadius: Radii.lg, padding: Spacing.lg, gap: Spacing.md, alignItems: 'center' },
});
