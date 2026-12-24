import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { BowlingColors, Radii, Spacing, Typography } from '@/constants/theme';
import {
  MAX_PLAYERS,
  MIN_PLAYERS,
  dropEvent,
  fromMask,
  playBalls,
  popcount,
  replayMatch,
  rollsBefore,
  toMask,
  turnEvent,
  type Ball,
} from '@/data/bowling/match';
import type { Throw, ThrowResult } from '@/data/bowling/physics';
import { viewGame } from '@/data/bowling/score';
import { loadPendingTurn, savePendingTurn, useBowlingPrefs, type PendingTurn } from '@/data/bowling/store';
import { appAlert } from '@/data/dialog-store';
import { newSeed } from '@/data/game';
import type { GameBridge } from '@/data/game-bridge';
import { t } from '@/i18n';

import { BowlingLane } from './bowling-lane';
import { BowlingStage, StageButton, StageHint, StageTitle } from './bowling-stage';
import { CALLOUT_MS, callOut } from './callout';
import { ScoreSheet } from './score-sheet';

/** How long a turn may sit still before the others can go on without it. */
const IDLE_MS = 2 * 60 * 1000;
const FULL_MASK = 1023;

/**
 * A match in a chat: the table, everyone's turns and the result.
 *
 * What is true comes from the chat's messages (data/bowling/match.ts). This
 * screen only adds where the viewer is: which turns they have watched, and the
 * balls of their own unfinished frame.
 */
export function BowlingMatch({ bridge, onPractice }: { bridge: GameBridge; onPractice: () => void }) {
  const { cloth } = useBowlingPrefs();
  const { meId, players, sendBowling } = bridge;
  const match = useMemo(() => replayMatch(bridge.bowling), [bridge.bowling]);
  const name = (id: string) =>
    id === meId ? t('bowling.you') : players.find((p) => p.id === id)?.name || '—';

  // ── Watching: turns are shown in order, from the latest one on arrival.
  const latest = match.turns[match.turns.length - 1]?.turn ?? 0;
  const [view, setView] = useState({ gameId: match.gameId, from: latest, ball: 0 });
  if (view.gameId !== match.gameId) setView({ gameId: match.gameId, from: latest, ball: 0 });
  const nextIndex = match.turns.findIndex((turn) => turn.turn >= view.from && turn.playerId !== meId);
  const watching = nextIndex >= 0 ? match.turns[nextIndex] : null;
  const rolls = watching ? rollsBefore(match, nextIndex) : match.rolls;

  // ── Throwing: the balls of my frame until its message is in the chat.
  const [pending, setPending] = useState<PendingTurn | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    void loadPendingTurn().then((stored) => {
      if (!alive) return;
      setPending(stored);
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);
  const myTurn = !watching && match.phase === 'playing' && !!meId && match.currentId === meId;
  const myBalls =
    myTurn && pending?.gameId === match.gameId && pending.turn === match.turn ? pending.balls : [];

  // ── The lane, for whichever of the two is going on.
  const throwerId = watching?.playerId ?? match.currentId;
  const seat = throwerId ? match.playerIds.indexOf(throwerId) : -1;
  const balls = watching ? watching.balls.slice(0, view.ball) : myBalls;
  const sheet = seat >= 0 ? rolls[seat] : [];
  const played = playBalls(sheet, balls);
  const frameDone = !!played?.frameDone;
  const mask = !played || frameDone ? FULL_MASK : played.standing;
  const lineRolls = played?.rolls ?? sheet;
  const ballKey = `${match.gameId}:${watching ? watching.turn : match.turn}:${throwerId}:${balls.length}`;
  // Keyed by the ball, not only by the pins: a strike puts the same ten back.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const standing = useMemo(() => fromMask(mask), [mask, ballKey]);
  const demoBall = watching?.balls[view.ball];

  const [callout, setCallout] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const advanceWatch = () => {
    if (!watching) return;
    const last = view.ball + 1 >= watching.balls.length;
    setView(
      last
        ? { gameId: match.gameId, from: watching.turn + 1, ball: 0 }
        : { ...view, from: watching.turn, ball: view.ball + 1 },
    );
  };

  const onResult = (result: ThrowResult, input: Throw) => {
    // For somebody else's ball the message says what fell, not this phone.
    const down = demoBall ? demoBall.down : toMask(result.knocked);
    setCallout(callOut(popcount(down), down === mask, viewGame(lineRolls).rerack, result.gutter));

    let commit = advanceWatch;
    if (!watching) {
      const ball: Ball = { ...input, down };
      const next = { gameId: match.gameId, turn: match.turn, balls: [...myBalls, ball] };
      savePendingTurn(next);
      commit = () => {
        setPending(next);
        if (meId && playBalls(sheet, next.balls)?.frameDone) sendBowling(turnEvent(match, meId, next.balls));
      };
    }
    timer.current = setTimeout(() => {
      setCallout(null);
      commit();
    }, CALLOUT_MS);
  };

  const skip = () => {
    if (!watching) return;
    if (timer.current) clearTimeout(timer.current);
    setCallout(null);
    setView({ gameId: match.gameId, from: watching.turn + 1, ball: 0 });
  };

  // ── Someone who stopped playing.
  const [idleKey, setIdleKey] = useState('');
  const waitKey = match.phase === 'playing' && !myTurn ? `${match.gameId}:${match.turn}:${match.currentId}` : '';
  useEffect(() => {
    if (!waitKey) return;
    const wait = setTimeout(() => setIdleKey(waitKey), IDLE_MS);
    return () => clearTimeout(wait);
  }, [waitKey]);
  const idle = !!waitKey && idleKey === waitKey;

  useEffect(() => {
    if (myTurn) AccessibilityInfo.announceForAccessibility(t('bowling.your_turn'));
  }, [myTurn]);

  const seated = !!meId && match.playerIds.includes(meId) && !match.out.includes(meId);
  const seats = Math.min(MAX_PLAYERS, players.length);

  const create = () => {
    if (!meId || seats < MIN_PLAYERS) return;
    sendBowling({ action: 'start', gameId: newSeed(), playerId: meId, seats });
  };
  const join = () => {
    if (meId) sendBowling({ action: 'join', gameId: match.gameId, playerId: meId });
  };
  const begin = () => {
    if (!meId) return;
    const { playerIds, rolls: empty, out } = match;
    sendBowling({ action: 'begin', gameId: match.gameId, playerId: meId, board: { playerIds, rolls: empty, out } });
  };
  const leave = () => {
    const go = () => {
      if (meId) sendBowling({ action: 'leave', gameId: match.gameId, playerId: meId });
    };
    if (match.phase === 'lobby') {
      go();
      return;
    }
    appAlert(t('bowling.leave'), t('bowling.leave_body'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('bowling.leave'), style: 'destructive', onPress: go },
    ]);
  };
  const drop = () => {
    const event = meId ? dropEvent(match, meId) : null;
    if (!event || !match.currentId) return;
    const who = name(match.currentId);
    appAlert(t('bowling.drop', { name: who }), t('bowling.drop_body', { name: who }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('bowling.drop', { name: who }), style: 'destructive', onPress: () => sendBowling(event) },
    ]);
  };

  // ── Panels
  const over = match.phase === 'ended' && !watching;
  let card = null;
  if (match.phase === 'none') {
    card = (
      <>
        <StageTitle>{t('bowling.row')}</StageTitle>
        <StageHint>{t('bowling.create_hint')}</StageHint>
        <StageButton main label={t('bowling.create')} onPress={create} disabled={!meId || seats < MIN_PLAYERS} />
        <StageButton label={t('bowling.practice')} onPress={onPractice} />
      </>
    );
  } else if (match.phase === 'lobby') {
    const enough = match.playerIds.length >= MIN_PLAYERS;
    card = (
      <>
        <StageTitle>{t('bowling.lobby')}</StageTitle>
        <StageHint>{t('bowling.lobby_count', { n: match.playerIds.length, max: match.seats })}</StageHint>
        <View>
          {match.playerIds.map((id) => (
            <Text key={id} style={styles.row} numberOfLines={1}>
              {name(id)}
            </Text>
          ))}
        </View>
        {seated ? (
          <>
            {enough ? null : <StageHint>{t('bowling.need_more')}</StageHint>}
            <StageButton main label={t('bowling.begin')} onPress={begin} disabled={!enough} />
            <StageButton label={t('bowling.leave')} onPress={leave} />
          </>
        ) : (
          <StageButton main label={t('bowling.join')} onPress={join} disabled={!meId} />
        )}
        <StageButton label={t('bowling.practice')} onPress={onPractice} />
      </>
    );
  } else if (over) {
    const scores = match.playerIds
      .map((id, i) => ({ id, score: viewGame(match.rolls[i]).score, out: match.out.includes(id) }))
      .sort((a, b) => Number(a.out) - Number(b.out) || b.score - a.score);
    const [first] = match.winnerIds;
    const title =
      match.winnerIds.length > 1
        ? t('bowling.tie')
        : first === meId
          ? t('bowling.you_won')
          : t('bowling.winner', { name: first ? name(first) : '—' });
    card = (
      <>
        <StageTitle>{title}</StageTitle>
        <View>
          {scores.map((s) => (
            <View key={s.id} style={styles.resultRow}>
              <Text style={[styles.row, styles.grow]} numberOfLines={1}>
                {name(s.id)}
                {s.out ? ` (${t('bowling.out')})` : ''}
              </Text>
              <Text style={styles.row}>{s.score}</Text>
            </View>
          ))}
        </View>
        <StageButton main label={t('bowling.rematch')} onPress={create} disabled={!meId || seats < MIN_PLAYERS} />
        <StageButton label={t('bowling.practice')} onPress={onPractice} />
      </>
    );
  }

  let footer = null;
  if (!card && watching) {
    footer = <StageButton label={t('bowling.skip')} onPress={skip} />;
  } else if (!card && myTurn && frameDone) {
    footer = (
      <>
        <StageHint>{t('bowling.resend_hint')}</StageHint>
        <StageButton
          main
          label={t('bowling.resend')}
          onPress={() => meId && sendBowling(turnEvent(match, meId, myBalls))}
        />
      </>
    );
  } else if (!card && myTurn) {
    footer = match.rolls[seat].length + myBalls.length === 0 ? <StageHint>{t('bowling.hint')}</StageHint> : null;
  } else if (!card && idle && match.currentId) {
    footer = seated ? (
      <StageButton label={t('bowling.drop', { name: name(match.currentId) })} onPress={drop} />
    ) : (
      <StageButton label={t('bowling.rematch')} onPress={create} />
    );
  }

  const status = watching
    ? t('bowling.watching', { name: name(watching.playerId) })
    : myTurn
      ? t('bowling.your_turn')
      : match.currentId
        ? t('bowling.turn_of', { name: name(match.currentId) })
        : '';

  return (
    <BowlingStage
      lane={
        <BowlingLane
          cloth={cloth}
          standing={standing}
          enabled={myTurn && ready && !frameDone && !callout}
          demo={demoBall ? { key: ballKey, input: demoBall } : null}
          onResult={onResult}
        />
      }
      aside={
        match.phase === 'playing' && seated ? (
          <Text style={styles.leave} onPress={leave} accessibilityRole="button">
            {t('bowling.leave')}
          </Text>
        ) : null
      }
      top={
        card ? null : (
          <>
            <ScoreSheet game={viewGame(lineRolls)} />
            <View style={styles.table}>
              {match.playerIds.map((id, i) => {
                const on = id === throwerId;
                const gone = match.out.includes(id);
                const ink = on ? styles.seatTextOn : styles.seatText;
                return (
                  <View key={id} style={[styles.seat, on && styles.seatOn, gone && styles.gone]} accessible>
                    <Text style={[styles.seatName, ink]} numberOfLines={1}>
                      {name(id)}
                    </Text>
                    <Text style={[styles.seatScore, ink]}>{viewGame(rolls[i]).score}</Text>
                  </View>
                );
              })}
            </View>
            <Text style={styles.status} accessibilityLiveRegion="polite">
              {status}
            </Text>
          </>
        )
      }
      callout={callout}
      card={card}
      footer={footer}
    />
  );
}

const styles = StyleSheet.create({
  leave: { ...Typography.label, color: BowlingColors.onStageMuted, paddingVertical: Spacing.md },
  table: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  // Three to a row, so six names stay readable on a narrow phone.
  seat: {
    flexGrow: 1,
    flexBasis: '30%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Radii.sm,
    backgroundColor: BowlingColors.panel,
  },
  seatOn: { backgroundColor: BowlingColors.panelActive },
  gone: { opacity: 0.5 },
  seatName: { ...Typography.label, flex: 1 },
  seatScore: { ...Typography.label, fontVariant: ['tabular-nums'] },
  seatText: { color: BowlingColors.onStage },
  seatTextOn: { color: BowlingColors.onActive },
  status: { ...Typography.bodyStrong, color: BowlingColors.onStage, textAlign: 'center' },
  row: { ...Typography.body, color: BowlingColors.onStage, paddingVertical: Spacing.xs, textAlign: 'left' },
  resultRow: { flexDirection: 'row', gap: Spacing.md },
  grow: { flex: 1 },
});
