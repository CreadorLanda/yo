import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Ionicons from '@expo/vector-icons/Ionicons';

import { DRAG_AWAY, KEEP_KEYBOARD, Modal } from '@/components/ui/keyboard-away';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { useChatVoice } from '@/hooks/use-chat-voice';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import {
  GAME_ID,
  MAX_ROUNDS,
  STATEMENT_COUNT,
  STATEMENT_MAX,
  allVoted,
  newNonce,
  newSeed,
  normalizeStatements,
  replayGame,
  sortedMemberIds,
  type GameMessagePayload,
} from '@/data/game';
import { lieCommitment } from '@/data/game-commit';
import { clearGameLies, deleteLie, loadLie, saveLie, secureLieStore, type Lie } from '@/data/game-secrets';

export interface GamePlayer {
  id: string;
  name: string;
  /** Without the leading @ — the room adds it. */
  username?: string;
  avatarUri?: string;
}

/** One message from the room's chat, already decrypted by the chat screen. */
export interface GameChatMessage {
  id: string;
  text: string;
  fromMe: boolean;
  senderName: string;
  senderUsername?: string;
}

/**
 * A display name plus the handle underneath.
 *
 * Two people in a group can share a display name; the handle is the part
 * that is unique.
 */
function handle(p?: GamePlayer | null): string {
  if (!p?.username) return '';
  return `@${p.username.replace(/^@/, '')}`;
}

export type GameRoomSend = (payload: GameMessagePayload) => void;

/**
 * Verdade ou mentira room — a fullscreen modal layered over the chat or the
 * call screen (audio keeps running underneath: this is only a view).
 */
export function GameRoom({
  visible,
  onClose,
  players,
  payloads,
  meId,
  onSend,
  chat,
  onSendText,
  onShareScore,
  canPlay = true,
  peerPresent = true,
  voiceIn,
}: {
  visible: boolean;
  onClose: () => void;
  players: GamePlayer[];
  payloads: GameMessagePayload[];
  meId: string | null;
  onSend: GameRoomSend;
  /** The group's ordinary messages, oldest first. */
  chat: GameChatMessage[];
  onSendText: (text: string) => void;
  /** Share the final deterministic scoreboard in the surrounding surface. */
  onShareScore?: (text: string) => void;
  /** Surrounding surface permission for starting and advancing the stream. */
  canPlay?: boolean;
  /**
   * False when the surrounding surface knows the other player left (a call
   * that ended). The game pauses: nothing new can be started or advanced.
   */
  peerPresent?: boolean;
  /** The chat whose people can talk while they play. Left out in a call, where they already do, and in a channel. */
  voiceIn?: string;
}) {
  const { colors } = useTheme();
  const { mic } = useChatVoice(visible && voiceIn && players.length > 1 ? voiceIn : null);
  const memberIds = useMemo(() => sortedMemberIds(players.map((p) => p.id)), [players]);
  const state = useMemo(() => replayGame(payloads, memberIds), [payloads, memberIds]);
  const me = players.find((p) => p.id === meId);
  const playerName = (id: string | null | undefined) =>
    players.find((p) => p.id === id)?.name ?? '—';

  const active = canPlay && peerPresent;
  const isAuthor = !!me && state.authorId === me.id;
  const iVoted = !!me && me.id in state.votes;
  const lieKey = `${state.seed}:${state.round}`;

  // The author's secret lives in SecureStore (data/game-secrets.ts), so a
  // restart or reload mid-round does not strand the round. `lieLoaded` tells
  // "not read yet" apart from "really lost".
  const [loaded, setLoaded] = useState<{ key: string; lie: Lie | null } | null>(null);
  useEffect(() => {
    if (!state.active || !isAuthor || state.phase === 'lobby') return;
    let cancelled = false;
    void loadLie(secureLieStore, state.seed, state.round).then((lie) => {
      if (!cancelled) setLoaded((prev) => (prev?.key === lieKey && prev.lie ? prev : { key: lieKey, lie }));
    });
    return () => {
      cancelled = true;
    };
  }, [state.active, state.seed, state.round, state.phase, isAuthor, lieKey]);
  const ownLie = isAuthor && loaded?.key === lieKey ? loaded.lie ?? undefined : undefined;
  const lieLoaded = loaded?.key === lieKey;

  // The secret has done its job once the round is revealed or skipped, or the
  // game is over: drop it.
  useEffect(() => {
    if (!isAuthor) return;
    if (state.ended) void clearGameLies(secureLieStore, state.seed).catch(() => {});
    else if (state.phase === 'revealed') void deleteLie(secureLieStore, state.seed, state.round).catch(() => {});
  }, [isAuthor, state.ended, state.phase, state.seed, state.round]);

  const [drafts, setDrafts] = useState<string[]>(() => Array(STATEMENT_COUNT).fill(''));
  const [lieDraft, setLieDraft] = useState<number | null>(null);
  const [scoreShared, setScoreShared] = useState(false);

  // A new round starts with an empty form.
  useEffect(() => {
    setDrafts(Array(STATEMENT_COUNT).fill(''));
    setLieDraft(null);
  }, [state.seed, state.round]);

  const normalized = normalizeStatements(drafts);
  const canSubmit = !!normalized && lieDraft != null && active;

  const startGame = () => {
    if (!active) return;
    onSend({
      kind: 'game',
      game: GAME_ID,
      action: 'start',
      seed: newSeed(),
      maxRounds: MAX_ROUNDS,
      playerId: me?.id,
      playerIds: memberIds,
    });
  };

  const joinGame = () => {
    if (!active || !me || state.playerIds.includes(me.id)) return;
    onSend({ kind: 'game', game: GAME_ID, action: 'join', playerId: me.id });
  };

  const submitStatements = () => {
    if (!canSubmit || !me || !normalized || lieDraft == null) return;
    const lie = { lieIndex: lieDraft, nonce: newNonce() };
    const { seed, round } = state;
    // Persist before the commitment leaves the device: a commitment without
    // its secret is a round that can never be revealed.
    void saveLie(secureLieStore, seed, round, lie)
      .catch(() => {})
      .then(() => {
        setLoaded({ key: lieKey, lie });
        sendStatements(lie);
      });
  };

  const sendStatements = (lie: Lie) => {
    if (!me || !normalized) return;
    onSend({
      kind: 'game',
      game: GAME_ID,
      action: 'statements',
      playerId: me.id,
      round: state.round,
      statements: normalized,
      commit: lieCommitment(state.round, lie.lieIndex, lie.nonce),
    });
  };

  const vote = (index: number) => {
    if (!active || !me || isAuthor || iVoted || state.phase !== 'voting') return;
    onSend({ kind: 'game', game: GAME_ID, action: 'vote', playerId: me.id, round: state.round, index });
  };

  const reveal = () => {
    if (!me || !ownLie || state.phase !== 'voting') return;
    onSend({
      kind: 'game',
      game: GAME_ID,
      action: 'reveal',
      playerId: me.id,
      round: state.round,
      lieIndex: ownLie.lieIndex,
      nonce: ownLie.nonce,
    });
  };

  // The author's device reveals by itself once everyone has voted.
  const autoRevealed = useRef<string | null>(null);
  useEffect(() => {
    if (!active || !isAuthor || !ownLie || state.phase !== 'voting' || !allVoted(state)) return;
    if (autoRevealed.current === lieKey) return;
    autoRevealed.current = lieKey;
    reveal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, isAuthor, ownLie, state.phase, state.votes, lieKey]);

  const next = () => {
    if (!active || !me || state.phase !== 'revealed') return;
    onSend({ kind: 'game', game: GAME_ID, action: 'next', playerId: me.id, round: state.round });
  };

  const skipRound = () => {
    if (!active || !me || !isAuthor || state.phase !== 'voting') return;
    onSend({ kind: 'game', game: GAME_ID, action: 'skip', playerId: me.id, round: state.round });
  };

  const endGame = () => {
    if (!active || !me) return;
    onSend({ kind: 'game', game: GAME_ID, action: 'end', playerId: me.id });
  };

  const shareScore = () => {
    if (!onShareScore || scoreShared || !state.ended) return;
    const scores = Object.entries(state.scoreboard)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([id, score]) => `${playerName(id)}: ${score}`)
      .join(' · ');
    const winner = state.winnerIds.length ? state.winnerIds.map(playerName).join(' & ') : '—';
    onShareScore(`${t('game.score_shared')} ${winner} — ${scores}`);
    setScoreShared(true);
  };

  const scoreRows = (
    <View style={styles.scoreRow}>
      {state.playerIds.map((id) => (
        <View
          key={id}
          style={[
            styles.tile,
            {
              backgroundColor: colors.surface,
              borderColor: state.authorId === id ? colors.primary : colors.border,
            },
          ]}
        >
          <Text style={[styles.tileName, { color: colors.text }]} numberOfLines={1}>
            {playerName(id)}
          </Text>
          <Text style={[styles.tileScore, { color: colors.primary }]}>
            {state.scoreboard[id] ?? 0}
          </Text>
        </View>
      ))}
    </View>
  );

  const statementCards = (opts: {
    onPick?: (i: number) => void;
    markLie?: number | null;
    myVote?: number | null;
  }) => (
    <View style={styles.cards}>
      {(state.statements ?? []).map((text, i) => {
        const isLie = opts.markLie === i;
        const picked = opts.myVote === i;
        const votersHere = state.phase === 'revealed'
          ? Object.entries(state.votes).filter(([, v]) => v === i).map(([id]) => playerName(id))
          : [];
        return (
          <Pressable
            key={i}
            disabled={!opts.onPick}
            onPress={() => opts.onPick?.(i)}
            accessibilityRole="button"
            style={[
              styles.card,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: isLie ? colors.danger : picked ? colors.primary : colors.border,
              },
            ]}
          >
            <Text style={[styles.cardIndex, { color: colors.textMuted }]}>{i + 1}</Text>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.cardText, { color: colors.text }]}>{text}</Text>
              {opts.markLie != null && (
                <Text style={[styles.cardTag, { color: isLie ? colors.danger : colors.success }]}>
                  {isLie ? t('game.tt_lie') : t('game.tt_truth')}
                </Text>
              )}
              {votersHere.length > 0 && (
                <Text style={[styles.cardVoters, { color: colors.textMuted }]}>
                  {t('game.tt_voted_by', { names: votersHere.join(', ') })}
                </Text>
              )}
            </View>
            {picked && <Ionicons name="checkmark-circle" size={20} color={colors.primary} />}
          </Pressable>
        );
      })}
    </View>
  );

  const pausedBanner = !peerPresent ? (
    <View style={[styles.banner, { backgroundColor: colors.surfaceMuted }]}>
      <Text style={[styles.bannerText, { color: colors.textSecondary }]}>{t('game.tt_paused')}</Text>
    </View>
  ) : null;

  const lastPoints = state.history.find((h) => h.round === state.round)?.points ?? {};

  return (
    <Modal transparent visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={[styles.overlay, { backgroundColor: colors.background }]}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.divider }]}>
          <View style={styles.headerLeft}>
            <Ionicons name="help-circle" size={22} color={colors.primary} />
            <View>
              <Text style={[styles.headerTitle, { color: colors.text }]}>{t('game.title')}</Text>
              <Text style={[styles.headerSub, { color: colors.textMuted }]}>
                {state.active && !state.ended
                  ? t('game.round_of', { round: state.round, max: state.maxRounds })
                  : t('game.not_started')}
              </Text>
            </View>
          </View>
          <View style={styles.headerRight}>
            {mic ? (
              <Pressable
                onPress={mic.toggle}
                hitSlop={8}
                style={[styles.mic, { backgroundColor: mic.on ? colors.primary : colors.surfaceMuted }]}
                accessibilityRole="switch"
                aria-checked={mic.on}
                accessibilityLabel={t(mic.on ? 'play.mic_on' : 'play.mic_off')}
              >
                <Ionicons name={mic.on ? 'mic' : 'mic-off'} size={20} color={mic.on ? colors.onPrimary : colors.text} />
              </Pressable>
            ) : null}
            <Pressable onPress={onClose} hitSlop={8} accessibilityLabel={t('common.close')}>
              <Ionicons name="chevron-down" size={24} color={colors.textSecondary} />
            </Pressable>
          </View>
        </View>

        <ScrollView keyboardDismissMode={DRAG_AWAY} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {pausedBanner}
          {state.active && state.phase !== 'lobby' ? scoreRows : null}

          {!state.active ? (
            <View style={styles.center}>
              <Ionicons name="help-circle" size={56} color={colors.primary} />
              <Text style={[styles.startTitle, { color: colors.text }]}>{t('game.title')}</Text>
              <Text style={[styles.startHint, { color: colors.textSecondary }]}>{t('game.start_hint')}</Text>
              <PrimaryButtonInline label={t('game.start')} onPress={startGame} disabled={players.length < 2 || !active} />
              {players.length < 2 && (
                <Text style={[styles.startHint, { color: colors.textMuted }]}>{t('game.need_two')}</Text>
              )}
            </View>
          ) : state.ended ? (
            <View style={styles.center}>
              <Ionicons name="trophy" size={48} color={colors.warning} />
              <Text style={[styles.winnerName, { color: colors.text }]}>
                {state.winnerIds.length === 0
                  ? t('game.tt_no_winner')
                  : state.winnerIds.map(playerName).join(' & ')}
              </Text>
              {state.winnerId ? (
                <Text style={[styles.handleLine, { color: colors.textMuted }]}>
                  {handle(players.find((p) => p.id === state.winnerId))}
                </Text>
              ) : null}
              <Text style={[styles.startHint, { color: colors.textSecondary }]}>
                {state.winnerIds.length === 0
                  ? t('game.tt_no_winner_hint')
                  : state.winnerIds.length > 1
                    ? t('game.tt_tie')
                    : t('game.winner')}
              </Text>
              {onShareScore ? (
                <PrimaryButtonInline
                  label={scoreShared ? t('game.score_shared_done') : t('game.share_score')}
                  onPress={shareScore}
                  disabled={scoreShared}
                  variant="secondary"
                />
              ) : null}
              {active ? <PrimaryButtonInline label={t('game.play_again')} onPress={startGame} /> : null}
            </View>
          ) : state.phase === 'lobby' ? (
            <View style={styles.center}>
              <Ionicons name="people" size={48} color={colors.primary} />
              <Text style={[styles.startTitle, { color: colors.text }]}>{t('game.waiting_players')}</Text>
              <Text style={[styles.startHint, { color: colors.textSecondary }]}>
                {t('game.waiting_players_hint')}
              </Text>
              {active && me && !state.playerIds.includes(me.id) ? (
                <PrimaryButtonInline label={t('game.join')} onPress={joinGame} />
              ) : null}
            </View>
          ) : state.phase === 'writing' ? (
            isAuthor ? (
              <View style={styles.form}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('game.tt_your_turn')}</Text>
                <Text style={[styles.startHint, { color: colors.textSecondary }]}>{t('game.tt_write_hint')}</Text>
                {drafts.map((d, i) => (
                  <View key={i} style={styles.draftLine}>
                    <Pressable
                      onPress={() => setLieDraft(i)}
                      hitSlop={8}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: lieDraft === i }}
                      accessibilityLabel={t('game.tt_mark_lie', { n: i + 1 })}
                    >
                      <Ionicons
                        name={lieDraft === i ? 'radio-button-on' : 'radio-button-off'}
                        size={24}
                        color={lieDraft === i ? colors.danger : colors.textMuted}
                      />
                    </Pressable>
                    <View style={[styles.draftInput, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                      <TextInput
                        style={[styles.draftText, { color: colors.text }]}
                        value={d}
                        onChangeText={(v) => setDrafts((prev) => prev.map((x, j) => (j === i ? v : x)))}
                        placeholder={t('game.tt_placeholder', { n: i + 1 })}
                        placeholderTextColor={colors.textMuted}
                        maxLength={STATEMENT_MAX}
                        multiline
                      />
                    </View>
                  </View>
                ))}
                <Text style={[styles.cardVoters, { color: colors.textMuted }]}>{t('game.tt_lie_hint')}</Text>
                <PrimaryButtonInline label={t('game.tt_submit')} onPress={submitStatements} disabled={!canSubmit} />
              </View>
            ) : (
              <View style={styles.center}>
                <Ionicons name="create-outline" size={44} color={colors.primary} />
                <Text style={[styles.challengePlayer, { color: colors.text }]}>{playerName(state.authorId)}</Text>
                <Text style={[styles.startHint, { color: colors.textSecondary }]}>{t('game.tt_writing')}</Text>
              </View>
            )
          ) : state.phase === 'voting' ? (
            <View style={styles.form}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                {isAuthor
                  ? t('game.tt_waiting_votes', { n: Object.keys(state.votes).length, total: state.playerIds.length - 1 })
                  : t('game.tt_pick_lie', { name: playerName(state.authorId) })}
              </Text>
              {statementCards({
                onPick: !isAuthor && !iVoted && active ? vote : undefined,
                markLie: isAuthor ? ownLie?.lieIndex ?? null : null,
                myVote: me ? state.votes[me.id] ?? null : null,
              })}
              {iVoted ? (
                <Text style={[styles.startHint, { color: colors.textSecondary }]}>{t('game.tt_voted_wait')}</Text>
              ) : null}
              {isAuthor && ownLie ? (
                <PrimaryButtonInline label={t('game.tt_reveal')} onPress={reveal} disabled={!active} />
              ) : null}
              {isAuthor && lieLoaded && !ownLie ? (
                <>
                  <Text style={[styles.startHint, { color: colors.textMuted }]}>{t('game.tt_lost_lie')}</Text>
                  <PrimaryButtonInline label={t('game.tt_skip')} onPress={skipRound} disabled={!active} variant="secondary" />
                </>
              ) : null}
              {state.revealRejected ? (
                <View style={[styles.banner, { backgroundColor: `${colors.danger}26` }]}>
                  <Text style={[styles.bannerText, { color: colors.danger }]}>{t('game.tt_bad_reveal')}</Text>
                </View>
              ) : null}
            </View>
          ) : (
            <View style={styles.form}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                {t('game.tt_revealed', { name: playerName(state.authorId) })}
              </Text>
              {statementCards({ markLie: state.skipped ? null : state.lieIndex })}
              {state.skipped ? (
                <Text style={[styles.startHint, { color: colors.textMuted }]}>{t('game.tt_skipped')}</Text>
              ) : null}
              <View style={{ gap: 2 }}>
                {Object.entries(lastPoints).map(([id, pts]) => (
                  <Text key={id} style={[styles.cardVoters, { color: colors.textSecondary }]}>
                    {t('game.tt_points', { name: playerName(id), n: pts })}
                  </Text>
                ))}
                {Object.keys(lastPoints).length === 0 ? (
                  <Text style={[styles.cardVoters, { color: colors.textMuted }]}>{t('game.tt_no_points')}</Text>
                ) : null}
              </View>
              <PrimaryButtonInline
                label={state.round >= state.maxRounds ? t('game.tt_see_result') : t('game.tt_next_round')}
                onPress={next}
                disabled={!active}
              />
            </View>
          )}

          {state.active && !state.ended && (
            <Pressable onPress={endGame} hitSlop={8} style={styles.endGame} disabled={!active}>
              <Text style={[styles.linkText, { color: colors.textMuted }]}>{t('game.end_game')}</Text>
            </Pressable>
          )}
        </ScrollView>

        {/*
          The room is a room: the chat lives here rather than behind the modal.
          These are ordinary messages on the ordinary send path, which is what
          keeps them end-to-end encrypted — the game adds no way to send
          anything in the clear.
        */}
        <RoomChat messages={chat} onSend={onSendText} bare={!state.active} />
      </KeyboardAvoidingView>
    </Modal>
  );
}

/**
 * The chat strip at the foot of the room.
 *
 * Deliberately compact: it is company for the game, not a replacement for
 * the full thread. It grows when there is no game running, because then
 * talking is the only thing to do here.
 */
function RoomChat({
  messages,
  onSend,
  bare,
}: {
  messages: GameChatMessage[];
  onSend: (text: string) => void;
  bare: boolean;
}) {
  const { colors } = useTheme();
  const [draft, setDraft] = useState('');
  const listRef = useRef<ScrollView>(null);

  // Follow the conversation. Without this the newest message lands below the
  // fold and the room looks like nobody is talking.
  useEffect(() => {
    if (messages.length === 0) return;
    const id = setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 60);
    return () => clearTimeout(id);
  }, [messages.length]);

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    onSend(text);
    setDraft('');
  };

  return (
    <View style={[styles.chatWrap, { borderTopColor: colors.divider }, bare && styles.chatWrapTall]}>
      <ScrollView
        keyboardDismissMode={DRAG_AWAY}
        ref={listRef}
        style={styles.chatList}
        contentContainerStyle={styles.chatListContent}
        keyboardShouldPersistTaps="handled"
      >
        {messages.length === 0 ? (
          <Text style={[styles.chatEmpty, { color: colors.textMuted }]}>
            {t('game.chat_empty')}
          </Text>
        ) : (
          messages.map((m) => (
            <View key={m.id} style={styles.chatRow}>
              <Text
                style={[
                  styles.chatSender,
                  { color: m.fromMe ? colors.primary : colors.textSecondary },
                ]}
                numberOfLines={1}
              >
                {m.senderUsername ? `@${m.senderUsername.replace(/^@/, '')}` : m.senderName}
              </Text>
              <Text style={[styles.chatText, { color: colors.text }]}>{m.text}</Text>
            </View>
          ))
        )}
      </ScrollView>

      <View style={[styles.chatComposer, { backgroundColor: colors.surfaceMuted }]} {...KEEP_KEYBOARD}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder={t('game.chat_placeholder')}
          placeholderTextColor={colors.textMuted}
          style={[styles.chatInput, { color: colors.text }]}
          onSubmitEditing={send}
          returnKeyType="send"
          multiline
          maxLength={2000}
        />
        <Pressable
          onPress={send}
          disabled={!draft.trim()}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('game.chat_send')}
        >
          <Ionicons
            name="arrow-up-circle"
            size={30}
            color={draft.trim() ? colors.primary : colors.textMuted}
          />
        </Pressable>
      </View>
    </View>
  );
}

/** Inline primary button without importing PrimaryButton (keeps this file self-contained). */
function PrimaryButtonInline({
  label,
  onPress,
  disabled,
  variant = 'primary',
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary';
}) {
  const { colors } = useTheme();
  const isPrimary = variant === 'primary';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.inlineBtn,
        isPrimary
          ? { backgroundColor: colors.primary }
          : { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
        pressed && { opacity: 0.8 },
        disabled && { opacity: 0.4 },
      ]}
    >
      <Text
        style={[
          styles.inlineBtnText,
          { color: isPrimary ? colors.onPrimary : colors.text },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

// TextInput imported at top.

const styles = StyleSheet.create({
  overlay: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
  },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg },
  mic: { width: Sizes.iconButton, height: Sizes.iconButton, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  headerTitle: { ...Typography.h3 },
  headerSub: { ...Typography.micro, marginTop: 2 },
  body: { padding: Spacing.lg, gap: Spacing.lg },
  center: { alignItems: 'center', justifyContent: 'center', gap: Spacing.md, paddingVertical: Spacing.xxxl },
  tilesRow: { flexDirection: 'row', gap: Spacing.sm, flexWrap: 'wrap' },
  tile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  tileActive: { transform: [{ scale: 1.04 }] },
  tileAvatar: {
    width: 24,
    height: 24,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileName: { ...Typography.micro, fontWeight: '600', maxWidth: 64 },
  tileHandle: { ...Typography.micro, fontSize: 10, maxWidth: 64 },
  handleLine: { ...Typography.caption, marginTop: 2 },
  chatWrap: { maxHeight: 210, borderTopWidth: StyleSheet.hairlineWidth },
  // With no game running there is nothing else on screen worth the space.
  chatWrapTall: { maxHeight: 340 },
  chatList: { maxHeight: 150 },
  chatListContent: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm, gap: Spacing.xs },
  chatEmpty: { ...Typography.caption, textAlign: 'center', paddingVertical: Spacing.lg },
  chatRow: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'baseline' },
  chatSender: { ...Typography.micro, fontWeight: '700', maxWidth: 110 },
  chatText: { ...Typography.caption, flex: 1 },
  chatComposer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
    margin: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.xl,
  },
  chatInput: { flex: 1, ...Typography.body, maxHeight: 90, padding: 0 },
  startTitle: { ...Typography.h1 },
  startHint: { ...Typography.body, textAlign: 'center', maxWidth: 300 },
  bigAvatar: {
    width: 96,
    height: 96,
    borderRadius: Radii.pill,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigAvatarText: { fontSize: 40, fontWeight: '800' },
  truthDareRow: { flexDirection: 'row', gap: Spacing.md, marginTop: Spacing.md },
  truthDareBtn: {
    borderWidth: 2,
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    minWidth: 130,
    alignItems: 'center',
  },
  challengeCard: {
    borderRadius: Radii.xl,
    padding: Spacing.xl,
    gap: Spacing.md,
    alignItems: 'center',
  },
  challengeTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  choicePill: { borderRadius: Radii.pill, paddingHorizontal: Spacing.md, paddingVertical: 4 },
  choicePillText: { fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  challengePlayer: { ...Typography.h2 },
  challengeText: { ...Typography.h3, textAlign: 'center' },
  challengeBy: { ...Typography.caption },
  actions: { gap: Spacing.sm, width: '100%', marginTop: Spacing.md },
  draftRow: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-end', width: '100%', maxWidth: 340 },
  draftInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  draftText: { ...Typography.body, minHeight: 40 },
  endGame: { alignItems: 'center', marginTop: Spacing.lg },
  linkText: { ...Typography.bodyStrong },
  winnerName: { ...Typography.h1 },
  inlineBtn: {
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    minWidth: 140,
  },
  inlineBtnText: { fontWeight: '700', fontSize: 15 },
  wheelOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.xl },
  wheelTitle: { ...Typography.h2 },
  wheelFrame: {
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wheelResult: { alignItems: 'center', gap: Spacing.sm },
  scoreRow: { flexDirection: 'row', gap: Spacing.sm, flexWrap: 'wrap' },
  tileScore: { ...Typography.micro, fontWeight: '800' },
  form: { gap: Spacing.md },
  sectionTitle: { ...Typography.h3, textAlign: 'center' },
  draftLine: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  cards: { gap: Spacing.sm },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderWidth: 2,
    borderRadius: Radii.lg,
    padding: Spacing.md,
  },
  cardIndex: { ...Typography.h3, width: 20, textAlign: 'center' },
  cardText: { ...Typography.body },
  cardTag: { ...Typography.micro, fontWeight: '700', textTransform: 'uppercase' },
  cardVoters: { ...Typography.caption },
  banner: { borderRadius: Radii.md, padding: Spacing.md },
  bannerText: { ...Typography.caption, textAlign: 'center' },
});
