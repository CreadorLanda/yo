import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { TableButton } from '@/components/play/bits';
import { Cheer } from '@/components/play/cheer';
import { ChessBoard } from '@/components/play/chess-board';
import { Taken } from '@/components/play/duel-table';
import { HelioName, HelioTalks } from '@/components/play/helio';
import { PlaceGround, useTable, useTableStyles } from '@/components/play/table-theme';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { ApiError } from '@/data/api/client';
import { playFounder, type ChessView, type PlayMatch, type PlayMove, type PlayTable } from '@/data/api/play';
import { useCurrentUser } from '@/data/auth-store';
import { appAlert } from '@/data/dialog-store';
import { HELIO, keepHelio, loadHelio, sayingOf, written, type HelioGame, type Saying } from '@/data/helio';
import { foresee } from '@/data/play-ahead';
import type { TableColors } from '@/data/play-theme';
import { useProfile } from '@/data/profile-store';
import { useSettledPage } from '@/hooks/use-settled-page';
import { stepTaken } from '@/data/guide-store';
import { t } from '@/i18n';

/** His move is known before my piece has landed. It is shown once it has. */
const LANDS = 330;

const HELLO: Saying = { when: 'start', n: 1 };

/**
 * Chess against Hélio, one of the founders, who is Stockfish underneath. There
 * is no clock and nothing counts for the ranking.
 */
export default function HelioScreen() {
  useEffect(() => stepTaken('play'), []);
  useSettledPage();
  const styles = useTableStyles(make);
  const c = useTable();
  const me = useCurrentUser()?.id ?? '';
  const profile = useProfile();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [game, setGame] = useState<HelioGame>({ white: true, moves: [] });
  const [match, setMatch] = useState<PlayMatch | null>(null);
  const [saying, setSaying] = useState<Saying>(HELLO);
  /** It did not get there. The game is as it was, with my move in it, to be sent again. */
  const [failed, setFailed] = useState(false);
  /** Each game that begins, for its board to be a new one. */
  const [n, setN] = useState(0);
  const run = useRef(0);

  /** Sends a game and shows what he answers. `before` is what was on the board, for him to have an opinion. */
  const send = async (next: HelioGame, before: ChessView | null, greets?: Saying) => {
    const mine = ++run.current;
    const began = Date.now();
    setGame(next);
    setFailed(false);
    try {
      const answer = await playFounder(HELIO, next);
      if (before) await new Promise((r) => setTimeout(r, Math.max(0, LANDS - (Date.now() - began))));
      if (mine !== run.current) return;
      const now = { ...next, moves: answer.moves };
      setGame(now);
      setMatch(answer.match);
      const words = greets ?? sayingOf(before, answer.match);
      if (words) setSaying(words);
      keepHelio(answer.match.over || !now.moves.length ? null : now);
    } catch (e) {
      if (mine !== run.current) return;
      // A game that he does not accept will not be accepted by asking again.
      if (e instanceof ApiError && e.status === 400) begin(next.white);
      else setFailed(true);
    }
  };

  const begin = (white: boolean) => {
    setMatch(null);
    setSaying(HELLO);
    setN((k) => k + 1);
    keepHelio(null);
    void send({ white, moves: [] }, null, HELLO);
  };

  useEffect(() => {
    void loadHelio().then((kept) => (kept ? send(kept, null, { when: 'back', n: 1 }) : send({ white: true, moves: [] }, null, HELLO)));
    const running = run;
    return () => {
      running.current += 1;
    };
    // Once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const view = match?.view as ChessView | undefined;
  const over = !!match?.over;
  const mine = !!match && !over && match.turn === me;

  const move = (m: PlayMove) => {
    if (!match || !view || !mine) return;
    // On the board at once: the server only confirms it, with his answer.
    const ahead = foresee({ game: 'chess', match } as PlayTable, me, m, Date.now());
    if (!ahead?.match) return;
    setMatch(ahead.match);
    void send({ ...game, moves: [...game.moves, written(m)] }, view);
  };
  const resign = () =>
    appAlert(t('play.resign_title'), undefined, [
      { text: t('play.stay'), style: 'cancel' },
      {
        text: t('play.resign'), style: 'destructive', onPress: () => {
          run.current += 1;
          keepHelio(null);
          setSaying({ when: 'resigned', n: 1 });
          setMatch((was) => was && { ...was, over: true, winner: HELIO, reason: 'resign', turn: undefined });
        },
      },
    ]);

  // Everything but the board has a height of its own, and the board takes what is left.
  const rest = 52 + 104 + 44 + 26 * 2 + 52 + 64 + insets.top + insets.bottom;
  const size = Math.floor(Math.max(200, Math.min(width - Spacing.md * 2, height - rest, 640)));
  const won = over && match?.winner === me;
  const status = failed
    ? t('play.helio_away')
    : over
      ? t(won ? 'play.you_won' : match?.winner ? 'play.helio_won' : 'play.helio_draw')
      : mine
        ? view?.check ? `${t('play.in_check')}. ${t('play.your_turn')}` : t('play.your_turn')
        : t('play.turn_of', { name: 'Hélio' });

  return (
    <View style={[styles.root, { backgroundColor: c.ground }]}>
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      <PlaceGround />
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/play'))} style={({ pressed }) => [styles.icon, pressed && { opacity: 0.6 }]} accessibilityRole="button" accessibilityLabel={t('common.back')}>
            <Ionicons name="chevron-back" size={24} color={c.text} />
          </Pressable>
          <Text style={styles.title} accessibilityRole="header">{t('play.game_chess')}</Text>
          <View style={styles.icon} />
        </View>

        <View style={styles.table}>
          <View style={[styles.him, { width: size }]}>
            <HelioTalks saying={saying} />
            <HelioName />
          </View>
          {view ? <Taken view={view} top /> : <View style={styles.taken} />}
          <View style={{ width: size, height: size }}>
            {view ? <ChessBoard key={n} view={view} size={size} over={over} fell={over && match?.winner ? 1 - view.players.indexOf(match.winner) : undefined} onMove={move} /> : null}
          </View>
          {view ? <Taken view={view} /> : <View style={styles.taken} />}
          <View style={[styles.me, { width: size }]}>
            <Avatar uri={profile.avatarUri} id={me} username={profile.username} size={36} />
            <Text style={[styles.status, (mine || over || failed) && styles.strong]} numberOfLines={2} accessibilityLiveRegion="polite">{status}</Text>
            {failed ? (
              <TableButton small tone="main" label={t('play.retry')} onPress={() => void send(game, null)} />
            ) : over ? null : (
              <TableButton small label={t('play.resign')} disabled={!match || !game.moves.length} onPress={resign} />
            )}
          </View>
        </View>

        <View style={styles.foot}>
          {over ? <TableButton tone="main" label={t('play.again')} onPress={() => begin(!game.white)} /> : null}
          {match && !over && !game.moves.length ? <TableButton label={t('play.helio_black')} onPress={() => begin(false)} /> : null}
        </View>
      </SafeAreaView>
      <Cheer won={won} over={over} />
    </View>
  );
}

const make = (c: TableColors) => StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', height: 52, paddingHorizontal: Spacing.sm },
  icon: { width: Sizes.hitTarget, height: Sizes.hitTarget, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  title: { ...Typography.h3, color: c.text, flex: 1, textAlign: 'center' },
  table: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  him: { gap: Spacing.xs, paddingHorizontal: Spacing.xs },
  taken: { height: 26 },
  me: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 52 },
  status: { ...Typography.callout, color: c.soft, flex: 1 },
  strong: { ...Typography.bodyStrong, color: c.text },
  foot: { minHeight: 64, paddingHorizontal: Spacing.lg, paddingBottom: Spacing.sm, justifyContent: 'center', width: '100%', maxWidth: 640, alignSelf: 'center' },
});
