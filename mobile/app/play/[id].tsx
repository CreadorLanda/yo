import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TableButton, plural } from '@/components/play/bits';
import { playError, useStrangerRules } from '@/components/play/consent';
import { GameTile } from '@/components/play/game-tile';
import { addFriend, InviteSheet, PeopleSheet, Request } from '@/components/play/table-sheets';
import { changeGame, GameOptions } from '@/components/play/table-options';
import { useLastMove } from '@/components/play/last-move';
import { GameRow, handRoom, isRound, ReactionTray, ResultCard, TableMain, useAtTheTable, useFading } from '@/components/play/table-view';
import { Avatar } from '@/components/ui/avatar';
import { Floating, useTable, useTableStyles } from '@/components/play/table-theme';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { PlayColors, Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import {
  getTableCard,
  reactAtTable,
  setPersonMedia,
  startGame,
  isWebTable,
  type PlayCard,
  type PlayMove,
  type PlayPerson,
  type PlayTable,
} from '@/data/api/play';
import { ApiError } from '@/data/api/client';
import { useCurrentUser } from '@/data/auth-store';
import { appAlert } from '@/data/dialog-store';
import { joinMedia, leaveMedia, setTableCamera, setTableMic, silenceTable, usePlayMedia } from '@/data/play-media';
import { accessKey, doorKey, firstName, gameNameKey, LATE_MOVES, leaveKey, playersOf, readGameId, stillPlaying, waitingMatch } from '@/data/play-model';
import { sendMove } from '@/data/play-send';
import type { TableColors } from '@/data/play-theme';
import { beatTable, dismissPlayNotice, dropReaction, refreshTable, sitDown, standUp, usePlay } from '@/data/play-store';
import { showToast } from '@/data/toast-store';
import { stepTaken } from '@/data/guide-store';
import { t } from '@/i18n';

const leaveScreen = () => (router.canGoBack() ? router.back() : router.replace('/play'));
const fail = (e: unknown) => showToast(playError(e), 'error');

/**
 * A game table. Outside it, a card that says what it is and how to get in;
 * inside, the room.
 */
export default function TableScreen() {
  useEffect(() => stepTaken('play'), []);
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useCurrentUser()?.id ?? '';
  const { table: at, ended, notice } = usePlay();
  const table = at?.id === id ? at : null;
  const [card, setCard] = useState<PlayCard | null>(null);
  const [failed, setFailed] = useState(false);
  const { guard, sheet } = useStrangerRules();
  const asked = useRef(false);

  const look = useCallback(async () => {
    try {
      const next = await getTableCard(id);
      if (isWebTable(next)) {
        // An invitation says which table, and not what is played at it: that game has a page of its own.
        router.replace({ pathname: '/games/web/[id]', params: { id: next.web.id, table: id } });
        return;
      }
      setFailed(false);
      // Let in while waiting: the door said they would walk in, even if the
      // answer itself never reached this phone.
      if (next.can === 'in' || (asked.current && next.can === 'join')) await sitDown(id);
      asked.current = next.can === 'pending';
      setCard(next);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setCard({ can: 'closed' } as PlayCard);
      else setFailed(true);
    }
  }, [id]);

  // Opening a table one already sits at walks straight in. Without a table or
  // its card there is nothing to draw: also when the seat was lost while
  // another screen was in front.
  const blank = !table && !card && !failed && !ended;
  useEffect(() => {
    if (blank) void look();
  }, [blank, look]);

  // Standing up is part of leaving the screen, however it is left.
  useEffect(
    () => () => {
      void leaveMedia();
      standUp(id);
    },
    [id],
  );

  // The host's answer, while waiting at the door.
  const answered = notice?.tableId === id && (notice.kind === 'accepted' || notice.kind === 'declined') ? notice : null;
  useEffect(() => {
    if (!answered) return;
    dismissPlayNotice(answered.id);
    if (answered.kind === 'accepted') void sitDown(id).catch(fail);
    else void look();
  }, [answered, id, look]);
  const waiting = !table && card?.can === 'pending';
  useEffect(() => {
    if (!waiting) return;
    const t0 = setInterval(() => void look(), 6000);
    return () => clearInterval(t0);
  }, [waiting, look]);

  // Swept while the phone was away: the table may still be there to rejoin.
  useEffect(() => {
    if (ended !== 'closed') return;
    void leaveMedia();
    void look();
  }, [ended, look]);

  // The host can choose a game this version does not know.
  const game = (table ?? card)?.game;
  const old = !!game && !readGameId(game);
  if (table && !ended && !old) return <Room table={table} me={me} />;
  return (
    <Outside
      card={card}
      kicked={ended === 'kicked'}
      old={old}
      failed={failed}
      onRetry={() => void look()}
      onEnter={() =>
        guard(async () => {
          if ((await sitDown(id)) === 'requested') await look();
        }, card ?? undefined)
      }
    >
      {sheet}
    </Outside>
  );
}

// ── the door ────────────────────────────────────────────────────────────────

function Outside({
  card,
  kicked,
  old,
  failed,
  onRetry,
  onEnter,
  children,
}: {
  card: PlayCard | null;
  kicked: boolean;
  /** A game from a newer version of the app. */
  old: boolean;
  failed: boolean;
  onRetry: () => void;
  onEnter: () => Promise<void>;
  children: React.ReactNode;
}) {
  const styles = useTableStyles(make);
  const c = useTable();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const can = kicked ? 'kicked' : old ? 'old' : card?.can;
  const live = !!card?.people?.length && can !== 'closed' && can !== 'kicked' && can !== 'old';
  const host = card?.people?.find((p) => p.user_id === card.host_id) ?? card?.people?.[0];
  const enter = async () => {
    setBusy(true);
    await onEnter();
    setBusy(false);
  };
  return (
    <View style={[styles.stage, { paddingTop: insets.top, paddingBottom: insets.bottom + Spacing.xl }]}>
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      <ScreenBackdrop veil={c.veil} />
      <View style={styles.bar}>
        <IconButton icon="chevron-back" label={t('common.back')} onPress={leaveScreen} />
      </View>
      <View style={styles.door}>
        {failed && !card ? (
          <>
            <Text style={styles.doorTitle}>{t('play.home_failed')}</Text>
            <TableButton label={t('play.retry')} onPress={onRetry} />
          </>
        ) : !can ? (
          <ActivityIndicator color={c.text} />
        ) : live && card ? (
          <Animated.View entering={FadeIn.duration(180)} style={styles.doorIn}>
            <GameTile
              bare
              game={card.game}
              height={176}
              line={`${t('play.at_table', { count: card.people.length, max: card.max_people })}, ${t(card.status === 'playing' ? 'play.playing_now' : 'play.waiting_now')}`}
              style={styles.doorArt}
            />
            <Text style={styles.doorTitle}>{t('play.table_of', { name: host?.name || host?.username || '' })}</Text>
            <View style={styles.doorFaces}>
              {card.people.map((p) => (
                <View key={p.user_id} style={styles.doorFace}>
                  <Avatar uri={p.avatar} id={p.user_id} username={p.username} size={52} />
                  <Text style={styles.doorName} numberOfLines={1}>{p.name || p.username}</Text>
                </View>
              ))}
            </View>
          </Animated.View>
        ) : can === 'old' ? (
          <Text style={styles.doorTitle}>{t('play.update_app')}</Text>
        ) : (
          <>
            <Text style={styles.doorTitle}>{t(can === 'kicked' ? 'play.kicked' : 'play.closed')}</Text>
            <Text style={styles.doorSub}>{t(can === 'kicked' ? 'play.kicked_body' : 'play.closed_body')}</Text>
          </>
        )}
      </View>
      <View style={styles.doorActions}>
        {can === 'join' || can === 'ask' || can === 'in' ? (
          <TableButton tone="main" busy={busy} label={t(can === 'ask' ? 'play.ask' : 'play.join')} onPress={() => void enter()} />
        ) : can === 'pending' ? (
          <View style={styles.pending}>
            <ActivityIndicator color={c.text} />
            <View style={{ flex: 1 }}>
              <Text style={styles.strong}>{t('play.asking')}</Text>
              <Text style={styles.soft}>{t('play.asking_body')}</Text>
            </View>
          </View>
        ) : card && (can === 'full' || can === 'declined' || can === 'friends_only') ? (
          <Text style={[styles.strong, { textAlign: 'center' }]}>{t(doorKey(card))}</Text>
        ) : can ? (
          <TableButton label={t('play.back_to_play')} onPress={() => router.replace('/play')} />
        ) : null}
      </View>
      {children}
    </View>
  );
}

// ── the room ────────────────────────────────────────────────────────────────

/** The title above and the controls below. */
const BARS = 44 + 72;

function Room({ table: now, me }: { table: PlayTable; me: string }) {
  const table = useLastMove(now);
  const styles = useTableStyles(make);
  const c = useTable();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const media = usePlayMedia();
  const { skew, reactions } = usePlay();
  const [people, setPeople] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [reacting, setReacting] = useState(false);
  const id = table.id;
  const host = table.host_id === me;
  const matched = table.origin === 'match';
  const mine = table.people.find((p) => p.user_id === me);
  const others = table.people.filter((p) => p.user_id !== me);
  const match = table.match;
  const inGame = table.status !== 'lobby' && !!match;
  const over = !!match?.over;
  const wide = width >= 900;
  const nameOf = (p?: PlayPerson) => firstName(p);

  // ── staying ──
  useEffect(() => {
    void joinMedia(id);
    const beat = setInterval(() => void beatTable(id), 15000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void beatTable(id);
    });
    return () => {
      clearInterval(beat);
      sub.remove();
    };
  }, [id]);

  const running = stillPlaying(table, me);
  const leaveAs = leaveKey(table);
  const leave = useCallback(() => {
    if (!running) return leaveScreen();
    appAlert(t('play.leave_title'), t(leaveAs), [
      { text: t('play.stay'), style: 'cancel' },
      { text: t('play.leave'), style: 'destructive', onPress: leaveScreen },
    ]);
  }, [running, leaveAs]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (reacting) setReacting(false);
      else leave();
      return true;
    });
    return () => sub.remove();
  }, [leave, reacting]);
  // The result and the next game sit where the tray opens.
  useEffect(() => {
    if (over) setReacting(false);
  }, [over]);

  useAtTheTable(match?.turn === me && !over);
  useFading(reactions, dropReaction);

  // ── voice and camera ──
  const [want, setWant] = useState<{ mic: boolean; cam: boolean } | null>(null);
  const [asking, setAsking] = useState<{ mic: boolean; cam: boolean } | null>(null);
  const [refusedTalk, setRefusedTalk] = useState(false);
  const other = matched ? others[0] : undefined;
  const open = table.media_open;
  const turnOn = async (what: 'mic' | 'cam', on: boolean) => {
    try {
      await (what === 'mic' ? setTableMic(on) : setTableCamera(on));
    } catch {
      showToast(t(what === 'mic' ? 'play.mic_refused' : 'play.cam_refused'), 'error');
    }
  };
  useEffect(() => {
    if (!open) void silenceTable();
  }, [open]);
  useEffect(() => {
    if (!open || !want || media.status !== 'on') return;
    setWant(null);
    void (async () => {
      if (want.mic) await turnOn('mic', true);
      if (want.cam) await turnOn('cam', true);
    })();
  }, [open, want, media.status]);

  const toggle = (what: 'mic' | 'cam') => {
    const on = what === 'mic' ? media.micOn : media.camOn;
    if (on) return void turnOn(what, false);
    if (media.status === 'failed') {
      void joinMedia(id);
      setWant({ mic: what === 'mic', cam: what === 'cam' });
      return;
    }
    if (open) return void turnOn(what, true);
    if (!matched) return void showToast(t('play.media_guest'));
    if (mine?.media_ok) return void showToast(t('play.media_waiting', { name: nameOf(other) }));
    setAsking({ mic: what === 'mic', cam: what === 'cam' });
  };
  const agree = async (what: { mic: boolean; cam: boolean }) => {
    setAsking(null);
    setWant(what);
    try {
      await setPersonMedia(id, me, true);
    } catch (e) {
      setWant(null);
      fail(e);
    }
  };

  // ── playing ──
  const [starting, setStarting] = useState(false);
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
      // Often a move that crossed with the clock: show how things stand.
      void refreshTable(id);
      if (!(e instanceof ApiError && LATE_MOVES.includes(e.code))) fail(e);
      return false;
    }
  };

  // Alone, the empty seat is what the room is about. After that the dock has it.
  const canInvite = !matched && !inGame && table.people.length < 2;
  const missing = table.min_players - table.people.length;
  // Round a table people keep their places at the end, with what the result leaves.
  const [foot, setFoot] = useState(0);
  const space = height - insets.top - insets.bottom - BARS - (over && isRound(table.game) ? foot : 0);

  return (
    <View style={[styles.stage, { paddingTop: insets.top }]}>
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      <ScreenBackdrop veil={c.veil} />
      <View style={styles.bar}>
        <View style={styles.barTitle} accessible accessibilityRole="header">
          <Text style={[Typography.h2, { color: c.text }]}>{t(gameNameKey(table.game))}</Text>
          {matched ? null : <Text style={styles.barSoft} numberOfLines={1}>{t(accessKey(table))}</Text>}
        </View>
        <Pressable onPress={() => setPeople(true)} hitSlop={8} style={styles.count} accessibilityRole="button" accessibilityLabel={t('play.people')}>
          <Ionicons name="people" size={18} color={c.text} />
          <Text style={styles.strong}>{table.people.length}</Text>
          {table.requests.length ? <View style={styles.dot} /> : null}
        </Pressable>
      </View>

      <TableMain
        table={table}
        me={me}
        media={media.faces}
        skew={skew}
        reactions={reactions}
        width={width}
        space={space}
        wide={wide}
        noteOf={(p) => (!matched && p.user_id === table.host_id ? t('play.host') : undefined)}
        onFace={(p) => (p.user_id === me ? toggle('cam') : setPeople(true))}
        onInvite={canInvite ? () => setInviting(true) : undefined}
        onMove={move}
      />

      <View style={styles.foot} onLayout={(e) => setFoot(e.nativeEvent.layout.height)}>
        {over ? (
          <ResultCard table={table} me={me}>
            {matched && other && !other.friend ? (
              <TableButton small icon="person-add-outline" label={t('play.add_friend', { name: nameOf(other) })} onPress={() => void addFriend(other)} />
            ) : playersOf(table).includes(me) ? (
              <TableButton small icon="trophy-outline" label={t('play.ranking')} onPress={() => router.push({ pathname: '/play/ranking', params: { game: table.game } })} />
            ) : null}
          </ResultCard>
        ) : null}

        {table.status !== 'playing' ? (
          matched ? (
            <View style={styles.startRow}>
              <View style={{ flex: 1 }}>
                <TableButton label={t('play.next_person')} onPress={() => router.replace({ pathname: '/play/match', params: { game: table.game } })} />
              </View>
              {other ? (
                <View style={{ flex: 1 }}>
                  <TableButton
                    tone={other.ready && !mine?.ready ? 'call' : 'main'}
                    busy={starting}
                    disabled={mine?.ready}
                    label={mine?.ready ? t('play.again_waiting', { name: nameOf(other) }) : t('play.again')}
                    onPress={() => void begin()}
                  />
                </View>
              ) : null}
            </View>
          ) : (
            <>
              {host ? (
                <GameRow value={table.game} onChange={(g) => changeGame(table, g, fail)} />
              ) : null}
              <GameOptions table={table} me={me} host={host} onFail={fail} />
              {waitingMatch(table) ? null : host ? (
                <TableButton
                  tone="main"
                  busy={starting}
                  disabled={missing > 0}
                  label={missing > 0 ? plural('play.need_more', missing) : over ? t('play.again') : t('play.start', { game: t(gameNameKey(table.game)) })}
                  onPress={() => void begin()}
                />
              ) : (
                <Text style={[styles.soft, styles.waitHost]}>
                  {missing > 0 ? plural('play.need_more', missing) : t('play.host_starts', { name: nameOf(table.people.find((p) => p.user_id === table.host_id)) })}
                </Text>
              )}
            </>
          )
        ) : null}
        {matched && other?.ready && !mine?.ready && over ? (
          <Text style={[styles.soft, { textAlign: 'center' }]}>{t('play.again_wants', { name: nameOf(other) })}</Text>
        ) : null}
        {media.status === 'failed' ? <Text style={[styles.soft, { textAlign: 'center' }]}>{t('play.media_failed')}</Text> : null}

      </View>

      <View style={[styles.dock, { paddingBottom: insets.bottom + Spacing.sm }]}>
        <IconButton big icon={media.micOn ? 'mic' : 'mic-off'} on={media.micOn} label={t(media.micOn ? 'play.mic_on' : 'play.mic_off')} onPress={() => toggle('mic')} />
        <IconButton big icon={media.camOn ? 'videocam' : 'videocam-off'} on={media.camOn} label={t(media.camOn ? 'play.cam_on' : 'play.cam_off')} onPress={() => toggle('cam')} />
        <IconButton big icon="happy-outline" on={reacting} label={t('play.react')} onPress={() => setReacting(!reacting)} />
        {matched ? (
          <IconButton big icon="flag-outline" label={t('play.report')} onPress={() => setPeople(true)} />
        ) : (
          <IconButton big icon="person-add-outline" label={t('play.invite')} onPress={() => setInviting(true)} />
        )}
        <IconButton big danger icon="exit-outline" label={t('play.leave')} onPress={leave} />
      </View>

      {/* What comes and goes floats over the table: a board that moves under a
          finger is a wrong move. */}
      <View
        pointerEvents="box-none"
        style={[
          styles.floating,
          { bottom: insets.bottom + 76 + handRoom(table, me, { width, space, wide }) },
        ]}
      >
        {table.requests.length && !people ? <Request loose table={table} asker={table.requests[0]} /> : null}
        {matched && other?.media_ok && !mine?.media_ok && !refusedTalk ? (
          <Floating style={styles.ask}>
            <View style={{ flex: 1 }}>
              <Text style={styles.askTitle} numberOfLines={2}>{t('play.media_wants', { name: nameOf(other) })}</Text>
              <Text style={styles.soft}>{t('play.media_wants_body')}</Text>
            </View>
            <TableButton small label={t('play.media_no')} onPress={() => setRefusedTalk(true)} />
            <TableButton small tone="main" label={t('play.media_yes')} onPress={() => void agree({ mic: true, cam: true })} />
          </Floating>
        ) : null}
        {asking ? (
          <Floating style={styles.ask}>
            <View style={{ flex: 1 }}>
              <Text style={styles.askTitle}>{t('play.media_ask')}</Text>
              <Text style={styles.soft}>{t('play.media_ask_body', { name: nameOf(other) })}</Text>
            </View>
            <TableButton small label={t('play.media_no')} onPress={() => setAsking(null)} />
            <TableButton small tone="main" label={t('play.media_yes')} onPress={() => void agree(asking)} />
          </Floating>
        ) : null}

        {reacting ? (
          <ReactionTray
            onPick={(r) => {
              setReacting(false);
              void reactAtTable(id, r).catch(() => {});
            }}
          />
        ) : null}
      </View>

      <PeopleSheet
        table={table}
        me={me}
        visible={people}
        onClose={() => setPeople(false)}
        onInvite={() => {
          setPeople(false);
          setInviting(true);
        }}
      />
      {matched ? null : <InviteSheet table={table} me={me} visible={inviting} onClose={() => setInviting(false)} />}
    </View>
  );
}

function IconButton({
  icon,
  label,
  onPress,
  big,
  on,
  danger,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  big?: boolean;
  on?: boolean;
  danger?: boolean;
}) {
  const styles = useTableStyles(make);
  const c = useTable();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.iconBtn,
        big && styles.iconBig,
        on && { backgroundColor: c.on },
        danger && { backgroundColor: PlayColors.leave },
        pressed && { opacity: 0.75 },
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-selected={!!on}
    >
      <Ionicons name={icon} size={big ? 23 : 24} color={danger ? PlayColors.paper : on ? c.onInk : c.text} />
    </Pressable>
  );
}

const make = (c: TableColors) => StyleSheet.create({
  stage: { flex: 1, backgroundColor: c.ground },
  bar: { minHeight: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.md },
  barTitle: { flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: Spacing.sm, paddingLeft: Spacing.xs },
  barSoft: { ...Typography.caption, color: c.soft, flexShrink: 1 },
  count: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: Spacing.md, borderRadius: Radii.pill, backgroundColor: c.pane },
  dot: { position: 'absolute', top: 0, right: 2, width: 10, height: 10, borderRadius: 5, backgroundColor: c.win },
  strong: { ...Typography.bodyStrong, color: c.text },
  soft: { ...Typography.caption, color: c.soft },


  foot: { paddingHorizontal: Spacing.md, gap: Spacing.sm, width: '100%', maxWidth: 640, alignSelf: 'center' },
  floating: { position: 'absolute', left: 0, right: 0, paddingHorizontal: Spacing.md, gap: Spacing.sm, maxWidth: 640, width: '100%', marginHorizontal: 'auto' },
  askTitle: { ...Typography.label, color: c.text },
  ask: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.md },
  startRow: { flexDirection: 'row', gap: Spacing.sm },
  waitHost: { textAlign: 'center', paddingVertical: Spacing.md },

  dock: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.md, paddingTop: Spacing.md },
  iconBtn: { width: Sizes.hitTarget, height: Sizes.hitTarget, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  iconBig: { width: 52, height: 52, backgroundColor: c.pane },

  door: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl, gap: Spacing.md },
  doorIn: { alignItems: 'center', width: '100%' },
  doorArt: { width: '100%', maxWidth: 400, borderRadius: Radii.xl, marginBottom: Spacing.xl },
  doorTitle: { ...Typography.h1, color: c.text, textAlign: 'center' },
  doorSub: { ...Typography.callout, color: c.soft, textAlign: 'center', marginTop: Spacing.xs, maxWidth: 340 },
  doorFaces: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Spacing.lg, marginTop: Spacing.xl },
  doorFace: { alignItems: 'center', gap: 6, width: 68 },
  doorName: { ...Typography.micro, color: c.text },
  doorActions: { paddingHorizontal: Spacing.xl, width: '100%', maxWidth: 480, alignSelf: 'center' },
  pending: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg, padding: Spacing.lg, borderRadius: Radii.xl, backgroundColor: c.pane },
});
