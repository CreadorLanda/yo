import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';

import { useTableStyles } from '@/components/play/table-theme';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { Spacing, Typography } from '@/constants/theme';
import {
  MAX_PLAYERS,
  MIN_PLAYERS,
  dropEvent,
  fromMask,
  laneOil,
  playBalls,
  popcount,
  replayMatch,
  rollsBefore,
  toMask,
  turnEvent,
  type Ball,
} from '@/data/bowling/match';
import { hearLive, tellLive, type Live } from '@/data/bowling/live';
import type { Throw, ThrowResult } from '@/data/bowling/physics';
import { viewGame } from '@/data/bowling/score';
import { loadPendingTurn, savePendingTurn, useBowlingPrefs, type PendingTurn } from '@/data/bowling/store';
import { appAlert } from '@/data/dialog-store';
import { newSeed } from '@/data/game';
import type { GameBridge } from '@/data/game-bridge';
import type { TableColors } from '@/data/play-theme';
import { useChatVoice } from '@/hooks/use-chat-voice';
import { useStableCallback } from '@/hooks/use-stable-callback';
import { t } from '@/i18n';

import { BowlingLane } from './bowling-lane';
import { BowlingStage, StageButton, StageHint, StageHow, StageIcon, StageTitle } from './bowling-stage';
import { callOut, worthReplay, type Callout } from './callout';
import type { Verdict } from './lane-props';
import { ScoreSheet } from './score-sheet';
import { Seats } from './seats';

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
  const styles = useTableStyles(make);
  const { cloth } = useBowlingPrefs();
  const { meId, players, sendBowling } = bridge;
  const match = useMemo(() => replayMatch(bridge.bowling), [bridge.bowling]);
  const person = (id: string) => players.find((p) => p.id === id);
  const name = (id: string) => (id === meId ? t('bowling.you') : person(id)?.name || '—');

  const voice = useChatVoice(bridge.chatId);

  // ── Watching: turns are shown in order, from the latest one on arrival.
  const latest = match.turns[match.turns.length - 1]?.turn ?? 0;
  const [view, setView] = useState({ gameId: match.gameId, from: latest, by: '', ball: 0 });
  if (view.gameId !== match.gameId) setView({ gameId: match.gameId, from: latest, by: '', ball: 0 });
  // By person too: when somebody leaves in the middle, the next one plays a turn with the same number.
  const seenOf = (turn: number, by: string) => (turn === view.from && by === view.by ? view.ball : 0);
  const nextIndex = match.turns.findIndex((turn) => turn.turn >= view.from && turn.playerId !== meId && seenOf(turn.turn, turn.playerId) < turn.balls.length);
  const past = nextIndex >= 0 ? match.turns[nextIndex] : null;

  // ── The turn that somebody plays right now, before its message comes.
  const { room } = voice;
  const { gameId, currentId } = match;
  const [heard, setHeard] = useState<{ gameId: string; from: string; live: Live } | null>(null);
  const hear = useStableCallback((from: string, live: Live) => {
    // Only whoever plays the turn that this phone is at. The next one may already be
    // playing where the message of this turn came sooner: it is said again, and taking
    // it now would leave the ball that is rolling here with nobody to go on for.
    if (from !== match.currentId || live.turn !== match.turn) return;
    // What says where the ball is held may come after the ball that was thrown.
    setHeard((was) => (was?.gameId === gameId && was.from === from && was.live.turn === live.turn && live.balls.length < was.live.balls.length ? was : { gameId, from, live }));
  });
  useEffect(() => {
    if (!room || !gameId) return;
    return hearLive(room, gameId, hear);
  }, [room, gameId, hear]);
  const live =
    !past && match.phase === 'playing' && currentId && currentId !== meId && heard?.gameId === gameId && heard.from === currentId && heard.live.turn === match.turn && match.turn >= view.from
      ? heard.live
      : null;
  // Its balls are shown only where they fit: what counts comes with the message.
  const fits = live && currentId ? playBalls(match.rolls[match.playerIds.indexOf(currentId)], live.balls) : null;
  const playing = live && fits ? { turn: live.turn, playerId: currentId!, balls: live.balls } : null;
  const watching = past ?? playing;
  const seenBalls = watching ? seenOf(watching.turn, watching.playerId) : 0;
  const rolls = past ? rollsBefore(match, nextIndex) : match.rolls;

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
  const balls = watching ? watching.balls.slice(0, seenBalls) : myBalls;
  const sheet = seat >= 0 ? rolls[seat] : [];
  const played = playBalls(sheet, balls);
  const frameDone = !!played?.frameDone;
  const mask = !played || frameDone ? FULL_MASK : played.standing;
  const lineRolls = played?.rolls ?? sheet;
  const ballKey = `${match.gameId}:${watching ? watching.turn : match.turn}:${throwerId}:${balls.length}`;
  // Keyed by the ball, not only by the pins: a strike puts the same ten back.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const standing = useMemo(() => fromMask(mask), [mask, ballKey]);
  const demoBall = watching?.balls[seenBalls];
  const game = viewGame(lineRolls);
  const fresh = game.rerack;

  const [callout, setCallout] = useState<Callout | null>(null);
  /** The ball that is rolling: what it did and, when it is mine, my frame with it. */
  const outcome = useRef<{ down: number; gutter: boolean; mine: PendingTurn | null } | null>(null);

  const advanceWatch = () => {
    if (!watching) return;
    // The last one of a turn that is on is not the end of it: more may come, and its message does.
    setView({ gameId: match.gameId, from: watching.turn, by: watching.playerId, ball: seenBalls + 1 });
  };

  /** The turn already sent from here: it goes once, whoever gets to it first. */
  const sent = useRef('');
  const sendTurn = useStableCallback((mine: PendingTurn) => {
    // As the match stands now: somebody may have left it while the ball rolled.
    if (!meId || match.currentId !== meId || match.gameId !== mine.gameId || match.turn !== mine.turn) return;
    const key = `${mine.gameId}:${mine.turn}`;
    if (sent.current === key || !playBalls(match.rolls[match.playerIds.indexOf(meId)], mine.balls)?.frameDone) return;
    sent.current = key;
    sendBowling(turnEvent(match, meId, mine.balls));
  });
  // One that was finished and never went, because the app was closed on it.
  useEffect(() => {
    if (ready && pending) sendTurn(pending);
  }, [ready, pending, match, sendTurn]);
  // Leaving before the last ball has been seen: the others need not wait for that.
  useEffect(
    () => () => {
      if (outcome.current?.mine) sendTurn(outcome.current.mine);
    },
    [sendTurn],
  );

  // ── What the others see of mine.
  const told = useRef<ReturnType<typeof tellLive> | null>(null);
  const tellNow = (thrown: Ball[], aim: number) => told.current?.now({ turn: match.turn, balls: thrown, aim });
  useEffect(() => {
    if (!room || !gameId) return;
    const mine = tellLive(room, gameId);
    told.current = mine;
    return () => {
      told.current = null;
      mine.stop();
    };
  }, [room, gameId]);
  const tellTurn = useStableCallback(() => {
    if (myTurn && ready) tellNow(myBalls, 0);
    else told.current?.quiet();
  });
  useEffect(() => tellTurn(), [myTurn, ready, room, match.turn, tellTurn]);

  const onThrown = (result: ThrowResult, input: Throw): Verdict => {
    // For somebody else's ball the message says what fell, not this phone.
    const down = demoBall ? demoBall.down : toMask(result.knocked);
    const mine = watching ? null : { gameId: match.gameId, turn: match.turn, balls: [...myBalls, { ...input, down } satisfies Ball] };
    // Before it is seen: closing the app on a bad ball does not take it back.
    if (mine) savePendingTurn(mine);
    if (mine) tellNow(mine.balls, 0);
    outcome.current = { down, gutter: result.gutter, mine };
    const cleared = down === mask;
    return { standing: fromMask(mask & ~down), party: cleared, replay: worthReplay(popcount(down), cleared, fresh) };
  };

  const onShown = () => {
    const o = outcome.current;
    if (o) setCallout(callOut(popcount(o.down), o.down === mask, fresh, o.gutter));
  };

  const onDone = () => {
    const o = outcome.current;
    outcome.current = null;
    setCallout(null);
    if (!o) return;
    if (!o.mine) return advanceWatch();
    setPending(o.mine);
    sendTurn(o.mine);
  };

  // New pins: whatever was still being said of the last ball is over.
  const onRack = () => {
    outcome.current = null;
    setCallout(null);
  };

  const skip = () => {
    if (!watching) return;
    outcome.current = null;
    setCallout(null);
    setView({ gameId: match.gameId, from: watching.turn + 1, by: '', ball: 0 });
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
  const over = match.phase === 'ended' && !past;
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
        <View style={styles.faces}>
          {match.playerIds.map((id) => (
            <View key={id} style={styles.face}>
              <Avatar uri={person(id)?.avatarUri} id={id} username={person(id)?.username} size={48} />
              <Text style={styles.faceName} numberOfLines={1}>
                {name(id)}
              </Text>
            </View>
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
              <Avatar uri={person(s.id)?.avatarUri} id={s.id} username={person(s.id)?.username} size={28} />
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

  const status = past
    ? t('bowling.watching', { name: name(past.playerId) })
    : myTurn
      ? t('bowling.your_turn')
      : match.currentId
        ? t('bowling.turn_of', { name: name(match.currentId) })
        : '';

  // Something stopped, and what can be done about it.
  let stuck = null;
  if (myTurn && frameDone) {
    stuck = (
      <>
        <StageHint>{t('bowling.resend_hint')}</StageHint>
        <StageButton main label={t('bowling.resend')} onPress={() => meId && sendBowling(turnEvent(match, meId, myBalls))} />
      </>
    );
  } else if (idle && !past && match.currentId) {
    stuck = seated ? (
      <StageButton label={t('bowling.drop', { name: name(match.currentId) })} onPress={drop} />
    ) : (
      <StageButton label={t('bowling.rematch')} onPress={create} />
    );
  }
  const firstBall = myTurn && !frameDone && match.rolls[seat].length + myBalls.length === 0;

  return (
    <BowlingStage
      lane={
        <BowlingLane
          cloth={cloth}
          standing={standing}
          oil={laneOil(match.gameId, game.current)}
          enabled={myTurn && ready && !frameDone && !callout}
          demo={demoBall ? { key: ballKey, input: demoBall, now: !past } : null}
          held={playing && !past ? live?.aim : undefined}
          onAim={(x) => tellNow(myBalls, x)}
          onThrown={onThrown}
          onShown={onShown}
          onDone={onDone}
          onRack={onRack}
        />
      }
      title={card ? undefined : status}
      aside={
        <>
        {voice.mic ? <StageIcon name={voice.mic.on ? 'mic' : 'mic-off'} on={voice.mic.on} label={t(voice.mic.on ? 'play.mic_on' : 'play.mic_off')} onPress={voice.mic.toggle} /> : null}
        {past ? (
          <StageIcon name="play-skip-forward" label={t('bowling.skip')} onPress={skip} />
        ) : match.phase === 'playing' && seated ? (
          <Text style={styles.leave} onPress={leave} accessibilityRole="button" accessibilityLabel={t('bowling.leave')}>
            {t('bowling.leave_short')}
          </Text>
        ) : null}
        </>
      }
      top={
        card ? null : (
          <Seats
            turnId={throwerId ?? null}
            seats={match.playerIds.map((id, i) => ({
              id,
              name: name(id),
              avatar: person(id)?.avatarUri,
              score: viewGame(rolls[i]).score,
              gone: match.out.includes(id),
              mic: voice.talks(id) ? 'talks' : voice.open(id) ? 'on' : undefined,
            }))}
          />
        )
      }
      callout={callout}
      card={card}
      footer={
        card ? null : (
          <>
            {stuck}
            {firstBall ? <StageHow /> : <ScoreSheet game={game} />}
          </>
        )
      }
    />
  );
}

const make = (c: TableColors) => StyleSheet.create({
  leave: { ...Typography.label, color: c.soft, paddingVertical: Spacing.md },
  faces: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Spacing.md },
  face: { alignItems: 'center', gap: Spacing.xs, width: 72 },
  faceName: { ...Typography.caption, color: c.text },
  row: { ...Typography.body, color: c.text, paddingVertical: Spacing.xs, fontVariant: ['tabular-nums'] },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  grow: { flex: 1 },
});
