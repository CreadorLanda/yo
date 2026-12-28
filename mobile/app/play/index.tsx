import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Switch, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PlaySheet, plural } from '@/components/play/bits';
import { playError, useStrangerRules } from '@/components/play/consent';
import { GameMark } from '@/components/play/game-art';
import { GameTile } from '@/components/play/game-tile';
import { useTable } from '@/components/play/table-theme';
import { BowlingSheet } from '@/components/game/bowling/bowling-sheet';
import { WebPoster } from '@/components/web-games/poster';
import { FounderRow, NewTableSheet } from '@/components/play/new-table-sheet';
import { Avatar } from '@/components/ui/avatar';
import { PrimaryButton } from '@/components/ui/primary-button';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { ApiError } from '@/data/api/client';
import { isWebTable, type GameId, type PlayCard, type PlayGame, type PlaySettings, type WebTableCard } from '@/data/api/play';
import { HELIO } from '@/data/helio';
import { foldLineKey, foldNameKey, SHARES_UNTIL, TILE_GAP } from '@/data/play-list';
import { doorKey, forTwo, GAME_PLAYERS, gameNameKey, gameWord } from '@/data/play-model';
import { useOffered } from '@/data/play-offered';
import { changePlaySettings, getPlay, refreshPlayHome, sitDown, toggleFavorite, usePlay } from '@/data/play-store';
import { showToast } from '@/data/toast-store';
import { loadWebGames, useWebGames } from '@/data/web-games/store';
import { cardDoor, seated } from '@/data/web-games/table-look';
import { useSettledPage } from '@/hooks/use-settled-page';
import { useTheme } from '@/hooks/use-theme';
import { Tips, tipSpot } from '@/components/guide/tips';
import { t } from '@/i18n';

/**
 * Where games start: the games themselves, someone to play with now, and the
 * tables already open around you.
 */
export default function PlayHomeScreen() {
  useSettledPage();
  const { colors } = useTheme();
  const table = useTable();
  const { fontScale } = useWindowDimensions();
  const { home, homeFailed } = usePlay();
  const [picked, setPicked] = useState<GameId | null>(null);
  const [bowling, setBowling] = useState(false);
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

  const offered = useOffered();
  const webGames = useWebGames();
  const games: Record<string, PlayGame> = Object.fromEntries(
    offered.map((id) => [
      id,
      home?.games.find((g) => g.id === id) ?? { id, min_players: GAME_PLAYERS[id].min, max_players: GAME_PLAYERS[id].max, favorite: false, active: 0, waiting: 0 },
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
  // Large type needs the whole width: two that share a row take one each.
  const share = fontScale <= SHARES_UNTIL ? styles.half : styles.whole;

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
          onPress={() => router.push('/play/ranking')}
          style={({ pressed }) => [styles.icon, pressed && { backgroundColor: colors.surfaceMuted }]}
          accessibilityRole="button"
          accessibilityLabel={t('play.ranking')}
        >
          <Ionicons name="trophy-outline" size={22} color={colors.text} />
        </Pressable>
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
              void Promise.all([refreshPlayHome(), loadWebGames({ now: true })]).finally(() => setPulling(false));
            }}
          />
        }
      >
        {home?.current ? (
          <Pressable
            onPress={() => router.push(`/play/${home.current!}`)}
            style={({ pressed }) => [styles.resume, { backgroundColor: table.main }, pressed && { opacity: 0.88 }]}
            accessibilityRole="button"
          >
            <Ionicons name="enter-outline" size={22} color={table.mainInk} />
            <Text style={[Typography.bodyStrong, { color: table.mainInk, flex: 1 }]}>{t('play.resume')}</Text>
            <Ionicons name="chevron-forward" size={18} color={table.mainInk} />
          </Pressable>
        ) : null}

        {home?.founders?.includes(HELIO) ? (
          <View style={styles.founder}>
            <FounderRow onPress={() => router.push('/play/helio')} />
          </View>
        ) : null}

        <View style={styles.posters}>
          <View ref={tipSpot('games')} collapsable={false} pointerEvents="none" style={[styles.firstPoster, { width: share === styles.half ? '48.5%' : '100%' }]} />
          {webGames?.map((game) => <WebPoster key={game.id} game={game} height={POSTER} style={share} />)}
          {offered.map((id) => (
            <Poster key={id} game={games[id]} style={share} onPress={() => setPicked(id)} onBell={() => void favorite(id)} />
          ))}
          <Pressable
            onPress={() => setBowling(true)}
            style={({ pressed }) => [share, pressed && { opacity: 0.9 }]}
            accessibilityRole="button"
            accessibilityLabel={`${t(foldNameKey('bowling'))}. ${t(foldLineKey('bowling'))}`}
          >
            <GameTile game="bowling" height={POSTER} line={t(foldLineKey('bowling'))} />
          </Pressable>
        </View>

        <View style={styles.section}>
          <Text style={[Typography.h3, { color: colors.text }]}>{t('play.quick')}</Text>
          <Text style={[Typography.callout, { color: colors.textSecondary }]}>{t('play.quick_hint')}</Text>
          <View style={styles.marks}>
            {offered.filter(forTwo).map((id) => (
              <Pressable
                key={id}
                onPress={() => void match(id)}
                style={({ pressed }) => [styles.mark, pressed && { opacity: 0.7 }]}
                accessibilityRole="button"
                accessibilityLabel={`${t('play.quick')}: ${t(gameNameKey(id))}`}
              >
                <View style={[styles.markDisc, { backgroundColor: table.tile }]}>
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

      <NewTableSheet game={picked ? games[picked] : null} onClose={() => setPicked(null)} />
      <BowlingSheet visible={bowling} onClose={() => setBowling(false)} />
      <AlertsSheet visible={alerts} settings={home?.settings} onClose={() => setAlerts(false)} />
      {sheet}
      <Tips screen="play" busy={!!picked || bowling || alerts} />
    </SafeAreaView>
  );
}

/** Every game has a tile of this height. */
const POSTER = 172;

/** A game on its tile: its pieces, its name, and what it is or who is playing it now. */
function Poster({ game, style, onPress, onBell }: { game: PlayGame; style: StyleProp<ViewStyle>; onPress: () => void; onBell: () => void }) {
  const { soft, focus } = useTable();
  const name = t(gameNameKey(game.id));
  const line = game.active > 0 ? plural('play.active', game.active) : t(foldLineKey(game.id));
  // The bell sits beside the poster's button, not in it: a button inside a
  // button is one a screen reader cannot reach.
  return (
    <View style={style}>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => pressed && { opacity: 0.9 }}
        accessibilityRole="button"
        accessibilityLabel={`${name}. ${line}. ${t(`play.about_${gameWord(game.id)}`)}`}
      >
        <GameTile game={game.id} height={POSTER} line={line} />
      </Pressable>
      <Pressable
        onPress={onBell}
        style={({ pressed }) => [styles.bell, pressed && { opacity: 0.6 }]}
        accessibilityRole="switch"
        aria-checked={game.favorite}
        accessibilityLabel={t('play.favorite_add', { game: name })}
      >
        <Ionicons name={game.favorite ? 'notifications' : 'notifications-outline'} size={20} color={game.favorite ? focus : soft} />
      </Pressable>
    </View>
  );
}

function TableRow({ card, guard }: { card: PlayCard | WebTableCard; guard: ReturnType<typeof useStrangerRules>['guard'] }) {
  const { colors } = useTheme();
  const [busy, setBusy] = useState(false);
  const host = card.people.find((p) => p.user_id === card.host_id) ?? card.people[0];
  const page = isWebTable(card) ? (card as WebTableCard) : null;
  const open = card.can === 'join' || card.can === 'in';
  const act = () =>
    guard(async () => {
      // Its own page asks what there is to ask, and says why when it does not open.
      if (page) {
        router.push({ pathname: '/games/web/[id]', params: { id: page.web.id, table: page.id } });
        return;
      }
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
    }, card);
  const at = page ? { count: seated(page), max: page.web.seats } : { count: card.people.length, max: card.max_people };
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
          {page?.web.name ?? t(gameNameKey(card.game))} · {t('play.at_table', at)}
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
          {t(page && cardDoor(page) === 'watch' ? 'webgames.watch' : doorKey(card))}
        </Text>
      </Pressable>
    </View>
  );
}

function AlertsSheet({ visible, settings, onClose }: { visible: boolean; settings?: PlaySettings; onClose: () => void }) {
  const c = useTable();
  const change = (patch: Partial<PlaySettings>) =>
    void changePlaySettings(patch).catch((e) => showToast(playError(e), 'error'));
  return (
    <PlaySheet visible={visible} onClose={onClose} title={t('play.alerts')}>
      {(['friends', 'anyone'] as const).map((who) => {
        const key = who === 'friends' ? 'notify_friends' : 'notify_anyone';
        return (
          <View key={who} style={styles.setting}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[Typography.bodyStrong, { color: c.text }]}>{t(`play.alerts_${who}`)}</Text>
              <Text style={[Typography.caption, { color: c.soft }]}>{t(`play.alerts_${who}_hint`)}</Text>
            </View>
            <Switch
              value={settings?.[key] ?? false}
              disabled={!settings}
              onValueChange={(on) => change({ [key]: on })}
              trackColor={{ true: c.main, false: c.line }}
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
  founder: { marginBottom: Spacing.md },
  // The same tiles as in the list a chat opens.
  /** Where the first game is, for the tip that speaks of it. */
  firstPoster: { position: 'absolute', top: 0, left: 0, height: POSTER },
  posters: { flexDirection: 'row', flexWrap: 'wrap', gap: TILE_GAP },
  half: { flexBasis: '45%', flexGrow: 1 },
  whole: { flexBasis: '100%' },
  bell: { position: 'absolute', top: 0, right: 0, width: Sizes.hitTarget, height: Sizes.hitTarget, alignItems: 'center', justifyContent: 'center' },
  section: { marginTop: Spacing.xl, gap: Spacing.xs },
  marks: { flexDirection: 'row', flexWrap: 'wrap', rowGap: Spacing.lg, marginTop: Spacing.md },
  mark: { alignItems: 'center', gap: 6, width: '25%' },
  markDisc: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center' },
  waiting: { position: 'absolute', top: -2, right: -2, minWidth: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 68 },
  faces: { height: 44 },
  faceRing: { position: 'absolute', padding: 2, borderRadius: 22 },
  rowText: { flex: 1, gap: 2 },
  join: { borderRadius: Radii.pill, paddingHorizontal: Spacing.lg, minHeight: Sizes.hitTarget, alignItems: 'center', justifyContent: 'center' },
  failed: { gap: Spacing.md, marginTop: Spacing.sm },
  bone: { height: 13, borderRadius: Radii.sm },
  setting: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg, paddingVertical: Spacing.md },
});
