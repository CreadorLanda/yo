import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PlaySheet, plural } from '@/components/play/bits';
import { playError, useStrangerRules } from '@/components/play/consent';
import { GameArt, GameMark } from '@/components/play/game-art';
import { GameGlass, useTable } from '@/components/play/table-theme';
import { NewTableSheet } from '@/components/play/new-table-sheet';
import { Avatar } from '@/components/ui/avatar';
import { PrimaryButton } from '@/components/ui/primary-button';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { ApiError } from '@/data/api/client';
import type { GameId, PlayCard, PlayGame, PlaySettings } from '@/data/api/play';
import { GAME_IDS, gameNameKey } from '@/data/play-model';
import { changePlaySettings, getPlay, refreshPlayHome, sitDown, toggleFavorite, usePlay } from '@/data/play-store';
import { showToast } from '@/data/toast-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * Where games start: the games themselves, someone to play with now, and the
 * tables already open around you.
 */
export default function PlayHomeScreen() {
  const { colors } = useTheme();
  const { chat } = useLocalSearchParams<{ chat?: string }>();
  const { home, homeFailed } = usePlay();
  const [picked, setPicked] = useState<GameId | null>(null);
  const [alerts, setAlerts] = useState(false);
  const [pulling, setPulling] = useState(false);
  const { guard, sheet } = useStrangerRules();

  useFocusEffect(
    useCallback(() => {
      void refreshPlayHome();
      const id = setInterval(() => void refreshPlayHome(), 15000);
      return () => clearInterval(id);
    }, []),
  );

  const games: Record<string, PlayGame> = Object.fromEntries(
    GAME_IDS.map((id) => [
      id,
      home?.games.find((g) => g.id === id) ?? { id, min_players: 2, max_players: 2, favorite: false, active: 0, waiting: 0 },
    ]),
  );
  const favorite = async (game: GameId) => {
    const on = !games[game].favorite;
    try {
      await toggleFavorite(game);
      showToast(t(on ? 'play.favorite_on' : 'play.favorite_off', { game: t(gameNameKey(game)) }), 'success');
    } catch (e) {
      showToast(playError(e), 'error');
    }
  };
  const match = (game: GameId) =>
    guard(async () => {
      // Read now, not when the screen was drawn: agreeing runs this again.
      if (!getPlay().home?.settings.strangers_ok) throw new ApiError(403, 'consent_required', '');
      router.push({ pathname: '/play/match', params: { game } });
    });
  const poster = (game: GameId, style: object, art: number) => (
    <Poster key={game} game={games[game]} style={style} art={art} onPress={() => setPicked(game)} onBell={() => void favorite(game)} />
  );

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]} edges={['top']}>
      <ScreenBackdrop />
      <View style={styles.header}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          style={({ pressed }) => [styles.icon, pressed && { backgroundColor: colors.surfaceMuted }]}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
        >
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <Text style={[Typography.h2, styles.title, { color: colors.text }]} accessibilityRole="header">
          {t('play.title')}
        </Text>
        <Pressable
          onPress={() => setAlerts(true)}
          style={({ pressed }) => [styles.icon, pressed && { backgroundColor: colors.surfaceMuted }]}
          accessibilityRole="button"
          accessibilityLabel={t('play.alerts')}
        >
          <Ionicons name="options-outline" size={22} color={colors.text} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.body}
        refreshControl={
          <RefreshControl
            refreshing={pulling}
            tintColor={colors.primary}
            onRefresh={() => {
              setPulling(true);
              void refreshPlayHome().finally(() => setPulling(false));
            }}
          />
        }
      >
        {home?.current ? (
          <Pressable
            onPress={() => router.push(`/play/${home.current!}`)}
            style={({ pressed }) => [styles.resume, { backgroundColor: colors.primary }, pressed && { opacity: 0.88 }]}
            accessibilityRole="button"
          >
            <Ionicons name="enter-outline" size={22} color={colors.onPrimary} />
            <Text style={[Typography.bodyStrong, { color: colors.onPrimary, flex: 1 }]}>{t('play.resume')}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.onPrimary} />
          </Pressable>
        ) : null}

        <View style={styles.posters}>
          {poster('maka', styles.wide, 164)}
          <View style={styles.pair}>
            {poster('chess', styles.tall, 172)}
            <View style={styles.stack}>
              {poster('checkers', styles.short, 96)}
              {poster('connect4', styles.short, 88)}
            </View>
          </View>
        </View>

        {chat ? null : (
          <View style={styles.section}>
            <Text style={[Typography.h3, { color: colors.text }]}>{t('play.quick')}</Text>
            <Text style={[Typography.callout, { color: colors.textSecondary }]}>{t('play.quick_hint')}</Text>
            <View style={styles.marks}>
              {GAME_IDS.map((id) => (
                <Pressable
                  key={id}
                  onPress={() => void match(id)}
                  style={({ pressed }) => [styles.mark, pressed && { opacity: 0.7 }]}
                  accessibilityRole="button"
                  accessibilityLabel={`${t('play.quick')}: ${t(gameNameKey(id))}`}
                >
                  <View style={styles.markDisc}>
                    <View style={styles.markGlass}>
                      <GameGlass game={id} />
                    </View>
                    <GameMark game={id} size={38} />
                    {games[id].waiting > 0 ? (
                      <View style={[styles.waiting, { backgroundColor: colors.success, borderColor: colors.background }]}>
                        <Text style={[Typography.micro, { color: colors.onPrimary }]}>{games[id].waiting}</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={[Typography.micro, { color: colors.text }]} numberOfLines={1}>
                    {t(gameNameKey(id))}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        <View style={styles.section}>
          <Text style={[Typography.h3, { color: colors.text }]}>{t('play.tables')}</Text>
          {!home && homeFailed ? (
            <View style={styles.failed}>
              <Text style={[Typography.callout, { color: colors.textSecondary }]}>{t('play.home_failed')}</Text>
              <PrimaryButton variant="secondary" label={t('play.retry')} onPress={() => void refreshPlayHome()} />
            </View>
          ) : !home ? (
            [0, 1].map((i) => (
              <View key={i} style={styles.row}>
                <View style={[styles.bone, { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surfaceMuted }]} />
                <View style={{ flex: 1, gap: 8 }}>
                  <View style={[styles.bone, { width: '52%', backgroundColor: colors.surfaceMuted }]} />
                  <View style={[styles.bone, { width: '36%', backgroundColor: colors.surfaceMuted }]} />
                </View>
              </View>
            ))
          ) : home.tables.length === 0 ? (
            <Text style={[Typography.callout, { color: colors.textSecondary }]}>{t('play.tables_empty')}</Text>
          ) : (
            home.tables.map((card) => <TableRow key={card.id} card={card} guard={guard} />)
          )}
        </View>
      </ScrollView>

      <NewTableSheet game={picked ? games[picked] : null} chatId={chat} onClose={() => setPicked(null)} />
      <AlertsSheet visible={alerts} settings={home?.settings} onClose={() => setAlerts(false)} />
      {sheet}
    </SafeAreaView>
  );
}

/** A game as its own poster: its colour, its pieces, who is playing it. */
function Poster({ game, style, art, onPress, onBell }: { game: PlayGame; style: object; art: number; onPress: () => void; onBell: () => void }) {
  const c = useTable().cloth[game.id];
  const name = t(gameNameKey(game.id));
  const wide = game.id === 'maka';
  // The bell sits beside the poster's button, not in it: a button inside a
  // button is one a screen reader cannot reach.
  return (
    <View style={style}>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.poster, !wide && game.id !== 'chess' && styles.posterShort, pressed && { opacity: 0.9 }]}
        accessibilityRole="button"
        accessibilityLabel={`${name}. ${t(`play.about_${game.id}`)}`}
      >
        <GameGlass game={game.id} />
        <View style={wide ? styles.artWide : game.id === 'chess' ? styles.artTall : styles.artShort} pointerEvents="none">
          <GameArt game={game.id} size={art} />
        </View>
        <View pointerEvents="none">
          <Text style={[wide ? Typography.display : Typography.h2, { color: c.ink }]} numberOfLines={1}>
            {name}
          </Text>
          {game.active > 0 || wide ? (
            <Text style={[Typography.caption, { color: c.soft }]} numberOfLines={1}>
              {game.active > 0 ? plural('play.active', game.active) : t('play.active_zero')}
            </Text>
          ) : null}
        </View>
      </Pressable>
      <Pressable
        onPress={onBell}
        hitSlop={8}
        style={({ pressed }) => [styles.bell, pressed && { opacity: 0.6 }]}
        accessibilityRole="switch"
        aria-checked={game.favorite}
        accessibilityLabel={t('play.favorite_add', { game: name })}
      >
        <Ionicons name={game.favorite ? 'notifications' : 'notifications-outline'} size={20} color={c.ink} />
      </Pressable>
    </View>
  );
}

function TableRow({ card, guard }: { card: PlayCard; guard: (a: () => Promise<void>) => Promise<void> }) {
  const { colors } = useTheme();
  const [busy, setBusy] = useState(false);
  const host = card.people.find((p) => p.user_id === card.host_id) ?? card.people[0];
  const open = card.can === 'join' || card.can === 'in';
  const act = () =>
    guard(async () => {
      if (!open && card.can !== 'ask') {
        router.push(`/play/${card.id}`);
        return;
      }
      setBusy(true);
      try {
        if (card.can !== 'in') await sitDown(card.id);
        router.push(`/play/${card.id}`);
      } finally {
        setBusy(false);
      }
    });
  return (
    <View style={styles.row}>
      <View style={[styles.faces, { width: 44 + 20 * (Math.min(3, card.people.length) - 1) }]}>
        {card.people.slice(0, 3).map((p, i) => (
          <View key={p.user_id} style={[styles.faceRing, { left: i * 20, zIndex: 3 - i, backgroundColor: colors.background }]}>
            <Avatar uri={p.avatar} id={p.user_id} username={p.username} size={40} />
          </View>
        ))}
      </View>
      <View style={styles.rowText}>
        <Text style={[Typography.bodyStrong, { color: colors.text }]} numberOfLines={1}>
          {t('play.table_of', { name: host?.name || host?.username || '' })}
        </Text>
        <Text style={[Typography.caption, { color: colors.textSecondary }]} numberOfLines={1}>
          {t(gameNameKey(card.game))} · {t('play.at_table', { count: card.people.length, max: card.max_people })}
          {card.status === 'playing' ? ` · ${t('play.playing_now')}` : ''}
        </Text>
      </View>
      <Pressable
        onPress={() => void act()}
        disabled={busy}
        style={({ pressed }) => [
          styles.join,
          open ? { backgroundColor: colors.primary } : { backgroundColor: colors.surfaceMuted },
          (pressed || busy) && { opacity: 0.7 },
        ]}
        accessibilityRole="button"
      >
        <Text style={[Typography.label, { color: open ? colors.onPrimary : colors.text }]}>
          {t({ in: 'play.resume', join: 'play.join', ask: 'play.ask', pending: 'play.asked', declined: 'play.declined', full: 'play.full', friends_only: 'play.friends_only', closed: 'play.closed' }[card.can])}
        </Text>
      </Pressable>
    </View>
  );
}

function AlertsSheet({ visible, settings, onClose }: { visible: boolean; settings?: PlaySettings; onClose: () => void }) {
  const { colors } = useTheme();
  const change = (patch: Partial<PlaySettings>) =>
    void changePlaySettings(patch).catch((e) => showToast(playError(e), 'error'));
  return (
    <PlaySheet visible={visible} onClose={onClose} title={t('play.alerts')}>
      {(['friends', 'anyone'] as const).map((who) => {
        const key = who === 'friends' ? 'notify_friends' : 'notify_anyone';
        return (
          <View key={who} style={styles.setting}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[Typography.bodyStrong, { color: colors.text }]}>{t(`play.alerts_${who}`)}</Text>
              <Text style={[Typography.caption, { color: colors.textSecondary }]}>{t(`play.alerts_${who}_hint`)}</Text>
            </View>
            <Switch
              value={settings?.[key] ?? false}
              disabled={!settings}
              onValueChange={(on) => change({ [key]: on })}
              trackColor={{ true: colors.primary, false: colors.border }}
              accessibilityLabel={t(`play.alerts_${who}`)}
            />
          </View>
        );
      })}
    </PlaySheet>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.sm, height: 52 },
  icon: { width: Sizes.hitTarget, height: Sizes.hitTarget, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1 },
  body: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xxxl },
  resume: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, borderRadius: Radii.lg, paddingHorizontal: Spacing.lg, minHeight: Sizes.control, marginBottom: Spacing.md },
  posters: { gap: Spacing.sm },
  pair: { flexDirection: 'row', gap: Spacing.sm },
  stack: { flex: 1, gap: Spacing.sm },
  poster: { flex: 1, borderRadius: Radii.xl, overflow: 'hidden', padding: Spacing.lg },
  posterShort: { padding: Spacing.md },
  wide: { height: 156 },
  tall: { flex: 1, height: 232 },
  short: { height: 112 },
  // Bigger than their corner and cut by it, the way cards lie on a table.
  artWide: { position: 'absolute', right: 6, top: 34 },
  artTall: { position: 'absolute', right: -8, bottom: -10 },
  artShort: { position: 'absolute', right: 4, bottom: -14 },
  bell: { position: 'absolute', top: 4, right: 4, width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  section: { marginTop: Spacing.xl, gap: Spacing.xs },
  marks: { flexDirection: 'row', justifyContent: 'space-between', marginTop: Spacing.md },
  mark: { alignItems: 'center', gap: 6, width: '24%' },
  markDisc: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center' },
  // Clipped by itself: the count hangs over the edge.
  markGlass: { ...StyleSheet.absoluteFillObject, borderRadius: 34, overflow: 'hidden' },
  waiting: { position: 'absolute', top: -2, right: -2, minWidth: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 68 },
  faces: { height: 44 },
  faceRing: { position: 'absolute', padding: 2, borderRadius: 22 },
  rowText: { flex: 1, gap: 2 },
  join: { borderRadius: Radii.pill, paddingHorizontal: Spacing.lg, minHeight: 36, alignItems: 'center', justifyContent: 'center' },
  failed: { gap: Spacing.md, marginTop: Spacing.sm },
  bone: { height: 13, borderRadius: Radii.sm },
  setting: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg, paddingVertical: Spacing.md },
});
