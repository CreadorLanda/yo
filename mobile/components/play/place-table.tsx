import Ionicons from '@expo/vector-icons/Ionicons';
import type { Room } from 'livekit-client';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { plural, TableButton } from '@/components/play/bits';
import { playError } from '@/components/play/consent';
import { changeGame, GameOptions } from '@/components/play/table-options';
import { useLastMove } from '@/components/play/last-move';
import { GameRow, ReactionTray, ResultCard, TableMain, useAtTheTable, useFading } from '@/components/play/table-view';
import { useTable, useTableStyles } from '@/components/play/table-theme';
import { WebPlace } from '@/components/web-games/place';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { reactAtTable, startGame, type PlayMove } from '@/data/api/play';
import { ApiError } from '@/data/api/client';
import { appAlert } from '@/data/dialog-store';
import type { FaceMedia } from '@/data/play-media';
import { gameNameKey, LATE_MOVES, leaveKey, waitingMatch } from '@/data/play-model';
import { sendMove } from '@/data/play-send';
import type { TableColors } from '@/data/play-theme';
import { changeRival, closePlace, dropPlaceReaction, PLACE_SEATS, rereadPlace, rivalsOf, seatedAt, sitAtPlace, standAtPlace, type PlaceGame } from '@/data/play-place';
import { showToast } from '@/data/toast-store';
import { useSize } from '@/hooks/use-size';
import { t } from '@/i18n';

const BAR = 44;
/** The button under the game, with the space over it. */
const BUTTON = 60;
const fail = (e: unknown) => showToast(playError(e), 'error');

type Props = {
  place: PlaceGame;
  me: string;
  /** What carries the moves of a game that runs in a page. */
  room: Room | null | undefined;
  /** The faces, from the call's or the live's room. */
  media: Record<string, FaceMedia>;
  leastFaces?: number;
  /** A tap on one's own tile. */
  onMyFace?: () => void;
};

export function PlaceTable(props: Props) {
  return props.place.page ? <WebPlace key={props.place.page.id} {...props} table={props.place.page} /> : <HouseTable {...props} />;
}

/**
 * A game inside a call or a live: who is playing, the board, and what this
 * person may do about it. It fills the space it is given; the call's or the
 * live's own controls stay around it, over the ground they stand on.
 */
function HouseTable({ place, me, media, leastFaces, onMyFace }: Props) {
  const styles = useTableStyles(make);
  const c = useTable();
  const { size, ref, onLayout } = useSize();
  const [foot, setFoot] = useState(0);
  const [reacting, setReacting] = useState(false);
  const [starting, setStarting] = useState(false);
  const table = useLastMove(place.table);
  const match = table?.match;
  const over = !!match?.over;
  useAtTheTable(!!match && match.turn === me && !over);
  useFading(place.reactions, dropPlaceReaction);
  if (!table) return null;

  const id = table.id;
  const rivals = rivalsOf(place);
  const seated = seatedAt(place, me);
  const playing = table.status === 'playing';
  const missing = table.min_players - table.people.length;
  const waits = waitingMatch(table);
  const starts = !playing && place.canRun && !waits;
  const wide = size.w >= 760 && size.w > size.h;

  const begin = async () => {
    setStarting(true);
    try {
      await startGame(id);
    } catch (e) {
      fail(e);
    } finally {
      setStarting(false);
    }
  };
  const move = async (m: PlayMove): Promise<boolean> => {
    try {
      await sendMove(id, m);
      return true;
    } catch (e) {
      void rereadPlace(place);
      if (!(e instanceof ApiError && LATE_MOVES.includes(e.code))) fail(e);
      return false;
    }
  };

  // Closing is for everyone, getting up only for oneself. What cannot be
  // undone is asked about; an empty table just goes.
  const close = () => {
    const end = () => void closePlace(place).catch(fail);
    const stand = () => void standAtPlace(place).catch(fail);
    const alone = table.people.length <= (seated ? 2 : 1);
    if (!place.canRun) {
      if (!playing) return stand();
      return appAlert(t('play.leave_title_here'), t(leaveKey(table)), [
        { text: t('play.stay'), style: 'cancel' },
        { text: t('play.just_me'), style: 'destructive', onPress: stand },
      ]);
    }
    if (!playing && alone) return end();
    appAlert(t('play.close_title'), t(playing ? 'play.close_body_playing' : 'play.close_body'), [
      { text: t('play.stay'), style: 'cancel' },
      ...(seated && !alone ? [{ text: t('play.just_me'), onPress: stand }] : []),
      { text: t('play.close_all'), style: 'destructive' as const, onPress: end },
    ]);
  };

  return (
    <View style={styles.fill} ref={ref} onLayout={onLayout}>
      <View style={styles.bar}>
        <View style={styles.name}>
          <Text style={[Typography.h2, { color: c.text }]} accessibilityRole="header">{t(gameNameKey(table.game))}</Text>
          {seated || !playing ? null : <Text style={styles.soft}>{t('play.watching')}</Text>}
        </View>
        {place.canSit && !seated && table.people.length < PLACE_SEATS ? (
          <TableButton small tone="main" label={t('play.sit')} onPress={() => void sitAtPlace(place).catch(fail)} />
        ) : null}
        {seated ? (
          <BarButton icon="happy-outline" on={reacting} label={t('play.react')} onPress={() => setReacting(!reacting)} />
        ) : null}
        {rivals.length ? <BarButton icon="swap-horizontal" label={t('play.rival_change')} onPress={() => void changeRival(place, rivals).catch(fail)} /> : null}
        {seated || place.canRun ? <BarButton icon="close" label={t('play.close_game')} onPress={close} /> : null}
      </View>

      {size.h > 0 ? (
        <TableMain
          table={table}
          me={me}
          media={media}
          skew={place.skew}
          reactions={place.reactions}
          width={size.w}
          // While it is played there is nothing under it, and what was there is still being measured.
          space={size.h - BAR - (playing && !over ? 0 : foot)}
          wide={wide}
          leastFaces={leastFaces}
          onFace={onMyFace ? (p) => p.user_id === me && onMyFace() : undefined}
          onMove={move}
        />
      ) : null}

      <View style={styles.foot} onLayout={(e) => setFoot(e.nativeEvent.layout.height)}>
        {/* A live leaves little height: what does not fit scrolls, and the button stays. */}
        {over || !playing ? (
          <ScrollView style={{ flexGrow: 0, maxHeight: Math.max(0, size.h - BAR - (starts ? BUTTON : 0)) }} contentContainerStyle={styles.above} showsVerticalScrollIndicator={false}>
            {over ? <ResultCard table={table} me={me} /> : null}
            {playing ? null : place.canRun ? (
              <>
                <GameRow value={table.game} onChange={(g) => changeGame(table, g, fail)} />
                <GameOptions table={table} me={me} host onFail={fail} />
              </>
            ) : (
              <View style={styles.wait}>
                {waits ? (
                  <GameOptions table={table} me={me} host={false} onFail={fail} />
                ) : (
                  <Text style={styles.waitText}>{missing > 0 ? plural('play.need_more', missing) : t('play.soon')}</Text>
                )}
                {!place.canSit && table.people.length < PLACE_SEATS ? <Text style={styles.waitText}>{t('play.ask_stage')}</Text> : null}
              </View>
            )}
          </ScrollView>
        ) : null}
        {starts ? (
          <TableButton
            tone="main"
            busy={starting}
            disabled={missing > 0}
            label={missing > 0 ? plural('play.need_more', missing) : over ? t('play.again') : t('play.start', { game: t(gameNameKey(table.game)) })}
            onPress={() => void begin()}
          />
        ) : null}
      </View>

      {reacting ? (
        <View style={styles.tray} pointerEvents="box-none">
          <ReactionTray
            onPick={(r) => {
              setReacting(false);
              void reactAtTable(id, r).catch(() => {});
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

export function BarButton({ icon, label, on, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; on?: boolean; onPress: () => void }) {
  const styles = useTableStyles(make);
  const c = useTable();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.barBtn, on && { backgroundColor: c.on }, pressed && { opacity: 0.7 }]}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-selected={!!on}
    >
      <Ionicons name={icon} size={20} color={on ? c.onInk : c.text} />
    </Pressable>
  );
}

const make = (c: TableColors) => StyleSheet.create({
  fill: { flex: 1, width: '100%', overflow: 'hidden' },
  bar: { height: BAR, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.md },
  name: { flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: Spacing.sm, paddingLeft: Spacing.xs },
  soft: { ...Typography.caption, color: c.soft },
  barBtn: { width: 36, height: 36, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: c.pane },
  foot: { paddingHorizontal: Spacing.md, gap: Spacing.sm, width: '100%', maxWidth: 640, alignSelf: 'center' },
  above: { gap: Spacing.sm },
  wait: { gap: 2, paddingVertical: Spacing.md },
  waitText: { ...Typography.caption, color: c.soft, textAlign: 'center' },
  tray: { position: 'absolute', top: BAR + Spacing.xs, left: Spacing.md, right: Spacing.md, alignItems: 'center' },
});
