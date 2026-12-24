import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PlaySheet, plural, TableButton } from '@/components/play/bits';
import { playError } from '@/components/play/consent';
import { GameRow } from '@/components/play/table-view';
import { useTable, useTableStyles } from '@/components/play/table-theme';
import { Avatar } from '@/components/ui/avatar';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { getRanking, type GameId, type PlayRanked, type PlayRanking, type RankScope, type RankShown } from '@/data/api/play';
import { gameNameKey, MAKA, readGameId } from '@/data/play-model';
import { levelKey, looksFor, rankParam, shareOf } from '@/data/play-ranking';
import { challenge, changePlaySettings } from '@/data/play-store';
import type { TableColors } from '@/data/play-theme';
import { showToast } from '@/data/toast-store';
import { useSettledPage } from '@/hooks/use-settled-page';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

const SCOPES: RankScope[] = ['friends', 'everyone'];
const SHOWN: RankShown[] = ['friends', 'everyone', 'nobody'];

/** Who is best at each game, among friends or among everyone who agreed to be seen. */
export default function RankingScreen() {
  useSettledPage();
  const styles = useTableStyles(make);
  const c = useTable();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ game?: string }>();
  const [game, setGame] = useState<GameId>(readGameId(params.game) ?? MAKA);
  const [scope, setScope] = useState<RankScope>('friends');
  const [data, setData] = useState<PlayRanking | null>(null);
  const [failed, setFailed] = useState(false);
  const [pulling, setPulling] = useState(false);
  const [showing, setShowing] = useState(false);
  const [calling, setCalling] = useState<string | null>(null);
  const asked = useRef(0);

  const load = useCallback(async () => {
    // Changing game twice quickly: only the last answer counts.
    const turn = ++asked.current;
    try {
      const next = await getRanking(game, scope);
      if (turn !== asked.current) return;
      setData(next);
      setFailed(false);
    } catch {
      if (turn === asked.current) setFailed(true);
    }
  }, [game, scope]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // What is on screen belongs to another game until the answer comes.
  const shown = data && data.game === game && data.scope === scope ? data : null;
  const me = shown?.me;
  const others = shown?.people.filter((p) => p.user_id !== me?.user_id) ?? [];

  const call = async (p: PlayRanked) => {
    setCalling(p.user_id);
    try {
      router.push(`/play/${await challenge(game, p.user_id)}`);
    } catch (e) {
      showToast(playError(e), 'error');
    } finally {
      setCalling(null);
    }
  };
  /** To the story editor, with the card on it: who sees it, and for how long, is chosen there. */
  const share = () => {
    if (!me || !shown) return;
    // Whoever is not in everyone's list has no place in it to show.
    const total = scope === 'everyone' && shown.shown !== 'everyone' ? 1 : shown.total;
    const looks = looksFor(me, total);
    router.push({ pathname: '/camera', params: { rank: rankParam({ rank: shareOf(game, scope, looks[0], me), looks }) } });
  };
  const show = async (ranking: RankShown) => {
    setShowing(false);
    try {
      await changePlaySettings({ ranking });
      await load();
    } catch (e) {
      showToast(playError(e), 'error');
    }
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]} edges={['top']}>
      <ScreenBackdrop />
      <View style={styles.header}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/play'))}
          style={({ pressed }) => [styles.icon, pressed && { backgroundColor: c.quiet }]}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
        >
          <Ionicons name="chevron-back" size={24} color={c.text} />
        </Pressable>
        <Text style={styles.title} accessibilityRole="header">{t('play.ranking')}</Text>
        <Pressable
          onPress={() => setShowing(true)}
          disabled={!data}
          style={({ pressed }) => [styles.icon, pressed && { backgroundColor: c.quiet }]}
          accessibilityRole="button"
          accessibilityLabel={t('play.rank_shown')}
        >
          <Ionicons name={data?.shown === 'nobody' ? 'eye-off-outline' : 'eye-outline'} size={22} color={c.text} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.body}
        refreshControl={
          <RefreshControl
            refreshing={pulling}
            tintColor={c.focus}
            onRefresh={() => {
              setPulling(true);
              void load().finally(() => setPulling(false));
            }}
          />
        }
      >
        <GameRow value={game} onChange={setGame} />
        <View style={styles.segments} accessibilityRole="radiogroup" accessibilityLabel={t('play.rank_scope')}>
          {SCOPES.map((s) => (
            <Pressable
              key={s}
              onPress={() => setScope(s)}
              style={[styles.segment, s === scope && { backgroundColor: c.on }]}
              accessibilityRole="radio"
              aria-checked={s === scope}
            >
              <Text style={[Typography.label, { color: s === scope ? c.onInk : c.text }]}>{t(`play.rank_scope_${s}`)}</Text>
            </Pressable>
          ))}
        </View>

        {!shown ? (
          failed ? (
            <View style={styles.note}>
              <Text style={styles.soft}>{t('play.rank_failed')}</Text>
              <TableButton label={t('play.retry')} onPress={() => void load()} />
            </View>
          ) : (
            [0, 1, 2].map((i) => <View key={i} style={styles.bone} />)
          )
        ) : (
          <>
            {me ? (
              <View style={styles.mine}>
                <View style={styles.mineTop}>
                  <Text style={styles.minePlace} maxFontSizeMultiplier={1.3}>{t('play.rank_place', { n: me.place })}</Text>
                  <View style={styles.who}>
                    <Text style={styles.name}>{`${plural('play.rank_points', me.points)} · ${t(levelKey(me.points))}`}</Text>
                    <Text style={styles.soft}>
                      {plural('play.rank_record', me.won, { played: me.played })}
                      {me.streak > 1 ? ` · ${t('play.rank_streak_n', { count: me.streak })}` : ''}
                    </Text>
                  </View>
                </View>
                <TableButton tone="main" icon="add-circle-outline" label={t('play.share_status')} onPress={share} />
              </View>
            ) : (
              <View style={styles.note}>
                <Text style={styles.soft}>{t('play.rank_none', { game: t(gameNameKey(game)) })}</Text>
                <TableButton tone="main" label={t('play.rank_play')} onPress={() => router.navigate('/play')} />
              </View>
            )}

            {scope === 'everyone' && shown.shown !== 'everyone' ? (
              <View style={styles.note}>
                <Text style={styles.soft}>{t('play.rank_hidden')}</Text>
                <TableButton small label={t('play.rank_appear')} onPress={() => void show('everyone')} />
              </View>
            ) : null}

            {others.length ? (
              <View>
                {shown.people.map((p) => (
                  <Row
                    key={p.user_id}
                    p={p}
                    mine={p.user_id === me?.user_id}
                    busy={calling === p.user_id}
                    onCall={scope === 'friends' && p.user_id !== me?.user_id ? () => void call(p) : undefined}
                  />
                ))}
              </View>
            ) : me ? (
              <Text style={[styles.soft, styles.alone]}>{t(`play.rank_alone_${scope}`)}</Text>
            ) : null}
          </>
        )}
      </ScrollView>

      <PlaySheet visible={showing} onClose={() => setShowing(false)} title={t('play.rank_shown')}>
        {SHOWN.map((s) => (
          <Pressable key={s} onPress={() => void show(s)} style={styles.choice} accessibilityRole="radio" aria-checked={data?.shown === s}>
            <View style={styles.who}>
              <Text style={styles.name}>{t(`play.rank_shown_${s}`)}</Text>
              <Text style={styles.soft}>{t(`play.rank_shown_${s}_hint`)}</Text>
            </View>
            <Ionicons name={data?.shown === s ? 'radio-button-on' : 'radio-button-off'} size={22} color={data?.shown === s ? c.focus : c.soft} />
          </Pressable>
        ))}
      </PlaySheet>
    </SafeAreaView>
  );
}

function Row({ p, mine, busy, onCall }: { p: PlayRanked; mine: boolean; busy: boolean; onCall?: () => void }) {
  const styles = useTableStyles(make);
  const c = useTable();
  const name = mine ? t('play.you') : p.name || p.username;
  const points = plural('play.rank_points', p.points);
  return (
    <View style={[styles.row, mine && { backgroundColor: c.pane }]}>
      <View
        accessible
        accessibilityLabel={`${t('play.rank_place', { n: p.place })} ${name}. ${points}. ${plural('play.rank_record', p.won, { played: p.played })}`}
        style={styles.rowTold}
      >
        <Text style={[styles.place, p.place === 1 && { color: c.win }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>{p.place}</Text>
        <Avatar uri={p.avatar} id={p.user_id} username={p.username} size={44} />
        <View style={styles.who}>
          <Text style={styles.name} numberOfLines={1}>{name}</Text>
          <Text style={styles.soft} numberOfLines={1}>{`${points} · ${t(levelKey(p.points))}`}</Text>
        </View>
      </View>
      {onCall ? <TableButton small label={t('play.challenge')} busy={busy} onPress={onCall} /> : null}
    </View>
  );
}

const make = (c: TableColors) => StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.sm, height: 52 },
  icon: { width: Sizes.hitTarget, height: Sizes.hitTarget, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  title: { ...Typography.h2, color: c.text, flex: 1 },
  body: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xxxl, gap: Spacing.lg },
  segments: { flexDirection: 'row', borderRadius: Radii.lg, padding: 3, backgroundColor: c.quiet },
  segment: { flex: 1, minHeight: Sizes.iconButton, alignItems: 'center', justifyContent: 'center', borderRadius: Radii.md },
  mine: { borderRadius: Radii.xl, padding: Spacing.lg, gap: Spacing.lg, backgroundColor: c.pane },
  mineTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg },
  minePlace: { fontSize: 44, lineHeight: 52, fontWeight: '800', letterSpacing: -1, color: c.text },
  who: { flex: 1, gap: 2 },
  name: { ...Typography.bodyStrong, color: c.text },
  soft: { ...Typography.callout, color: c.soft },
  alone: { textAlign: 'center' },
  note: { gap: Spacing.md, alignItems: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: 64, borderRadius: Radii.lg, paddingHorizontal: Spacing.sm },
  rowTold: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  place: { ...Typography.h3, color: c.text, minWidth: 28, textAlign: 'center' },
  choice: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg, paddingVertical: Spacing.md },
  bone: { height: 64, borderRadius: Radii.lg, backgroundColor: c.quiet },
});
