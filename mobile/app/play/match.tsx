import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TableButton, useNow } from '@/components/play/bits';
import { playError, RulesSheet } from '@/components/play/consent';
import { GameMark } from '@/components/play/game-art';
import { SearchRing } from '@/components/play/turn-ring';
import { Avatar } from '@/components/ui/avatar';
import { useTable, useTableStyles } from '@/components/play/table-theme';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { stopMatching, type GameId } from '@/data/api/play';
import { ApiError } from '@/data/api/client';
import { useCurrentUser } from '@/data/auth-store';
import { clockText, gameNameKey, readGameId } from '@/data/play-model';
import type { TableColors } from '@/data/play-theme';
import { clearMatched, lookForMatch, toggleFavorite, usePlay } from '@/data/play-store';
import { useProfile } from '@/data/profile-store';
import { showToast } from '@/data/toast-store';
import { t } from '@/i18n';

/**
 * Looking for someone to play. My seat on one side, an empty one on the
 * other with the turn line going round it: the table is set, it wants a person.
 */
export default function MatchScreen() {
  const game = readGameId(useLocalSearchParams<{ game: string }>().game);
  // A link to a game this version does not know leads to the ones it does.
  return game ? <Looking game={game} /> : <Redirect href="/play" />;
}

function Looking({ game }: { game: GameId }) {
  const styles = useTableStyles(make);
  const c = useTable();
  const me = useCurrentUser();
  const profile = useProfile();
  const { matched, home } = usePlay();
  const [waiting, setWaiting] = useState<number | null>(null);
  const [found, setFound] = useState<string | null>(null);
  const [rules, setRules] = useState(false);
  const [round, setRound] = useState(0);
  const [since] = useState(() => Date.now());
  const seconds = Math.max(0, Math.floor((useNow(1000) - since) / 1000));
  const name = t(gameNameKey(game));

  useEffect(() => {
    clearMatched();
    let gone = false;
    const look = async () => {
      try {
        const res = await lookForMatch(game);
        if (gone) return;
        setWaiting(res.waiting);
        if (res.tableId) setFound(res.tableId);
      } catch (e) {
        if (gone) return;
        // Turned off on another phone since this one last looked.
        if (e instanceof ApiError && e.code === 'consent_required') {
          clearInterval(id);
          setRules(true);
          return;
        }
        // A dropped connection tries again on the next beat.
        if (e instanceof ApiError && e.status >= 400 && e.status < 500) {
          showToast(playError(e), 'error');
          router.back();
        }
      }
    };
    void look();
    const id = setInterval(() => void look(), 5000);
    return () => {
      gone = true;
      clearInterval(id);
      void stopMatching().catch(() => {});
    };
  }, [game, round]);

  const table = found ?? matched;
  useEffect(() => {
    if (!table) return;
    // Long enough to read that someone was found.
    const id = setTimeout(() => router.replace(`/play/${table}`), 900);
    return () => clearTimeout(id);
  }, [table]);

  const favorite = home?.games.find((g) => g.id === game)?.favorite;
  const long = seconds >= 45;
  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      <ScreenBackdrop veil={c.veil} />
      <View style={styles.middle}>
        <View style={styles.seats}>
          <View style={styles.seat}>
            <Avatar uri={profile.avatarUri} id={me?.id} username={profile.username} size={76} />
          </View>
          <View style={styles.mark}>
            <GameMark game={game} size={52} />
          </View>
          <View style={[styles.seat, styles.empty]}>{table ? null : <SearchRing w={SEAT_W} h={SEAT_H} radius={Radii.xl} />}</View>
        </View>
        <Text style={styles.title} accessibilityLiveRegion="polite">
          {table ? t('play.found') : t('play.searching', { game: name })}
        </Text>
        <Text style={styles.sub}>
          {table
            ? ' '
            : long
              ? t('play.searching_long')
              : waiting !== null && waiting <= 1 && seconds >= 4
                ? t('play.searching_alone', { game: name })
                : t('play.searching_since', { time: clockText(seconds * 1000) })}
        </Text>
      </View>
      <View style={styles.actions}>
        {long && home && !favorite ? (
          <TableButton
            tone="main"
            icon="notifications-outline"
            label={t('play.notify_me')}
            onPress={() =>
              void toggleFavorite(game)
                .then(() => showToast(t('play.favorite_on', { game: name }), 'success'))
                .catch((e) => showToast(playError(e), 'error'))
            }
          />
        ) : null}
        <TableButton label={t('play.cancel_search')} disabled={!!table} onPress={() => (router.canGoBack() ? router.back() : router.replace('/play'))} />
      </View>
      <RulesSheet
        visible={rules}
        onClose={() => {
          setRules(false);
          router.back();
        }}
        onAgreed={() => {
          setRules(false);
          setRound((n) => n + 1);
        }}
      />
    </SafeAreaView>
  );
}

const SEAT_W = 124;
const SEAT_H = 156;

const make = (c: TableColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.ground },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.xl },
  seats: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginBottom: Spacing.xxl },
  seat: { width: SEAT_W, height: SEAT_H, borderRadius: Radii.xl, backgroundColor: c.pane, alignItems: 'center', justifyContent: 'center' },
  empty: { backgroundColor: 'transparent' },
  mark: { width: 56, alignItems: 'center' },
  title: { ...Typography.h2, color: c.text, textAlign: 'center' },
  sub: { ...Typography.callout, color: c.soft, textAlign: 'center', marginTop: Spacing.sm, minHeight: 60, maxWidth: 340 },
  actions: { gap: Spacing.md, padding: Spacing.xl, width: '100%', maxWidth: 480, alignSelf: 'center' },
});
