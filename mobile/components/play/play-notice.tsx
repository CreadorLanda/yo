import Ionicons from '@expo/vector-icons/Ionicons';
import { router, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TableButton } from '@/components/play/bits';
import { GameMark } from '@/components/play/game-art';
import { useTable, useTableStyles } from '@/components/play/table-theme';
import { SheetGlass } from '@/components/ui/sheet-glass';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useCurrentUser } from '@/data/auth-store';
import { gameNameKey, readGameId } from '@/data/play-model';
import type { TableColors } from '@/data/play-theme';
import { handleCreationsEvent } from '@/data/creations/off-list';
import { catchUpPlay, dismissPlayNotice, handlePlayEvent, usePlay, type PlayNotice } from '@/data/play-store';
import { keepRealtime } from '@/data/realtime-socket';
import { t } from '@/i18n';

function words(n: PlayNotice): string {
  const game = t(gameNameKey(n.game));
  switch (n.kind) {
    case 'invite':
      return t('play.invite_from', { name: n.from, game });
    case 'wanted':
      return n.from ? t('play.wanted_from', { name: n.from, game }) : t('play.wanted_anyone', { game });
    case 'accepted':
      return t('play.accepted_note', { game });
    case 'declined':
      return t('play.declined_note', { game });
  }
}

/** Someone wants to play. A banner over any screen, gone by itself. */
export function PlayNoticeHost() {
  const styles = useTableStyles(make);
  const c = useTable();
  const { notice } = usePlay();
  const atTable = /^\/play\/./.test(usePathname());
  // The chat list listens for the whole app. In a browser the tab pager drops
  // it whenever a screen covers another tab, so games listen from here there.
  const me = useCurrentUser()?.id;
  useEffect(() => {
    if (Platform.OS !== 'web' || !me) return;
    return keepRealtime(
      (evt) => void (handleCreationsEvent(evt?.type, evt?.payload) || handlePlayEvent(evt?.type, evt?.payload)),
      catchUpPlay,
    );
  }, [me]);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => dismissPlayNotice(notice.id), notice.kind === 'declined' ? 5000 : 12000);
    return () => clearTimeout(id);
  }, [notice]);
  if (!notice || !readGameId(notice.game)) return null;

  const open = () => {
    dismissPlayNotice(notice.id);
    // From one table to another: the old one is left, not kept underneath.
    const go = atTable ? router.replace : router.push;
    if (notice.tableId) go(`/play/${notice.tableId}`);
    else go({ pathname: '/play/match', params: { game: notice.game } });
  };
  return (
    <SafeAreaView style={styles.wrap} edges={['top']} pointerEvents="box-none">
      <Animated.View key={notice.id} entering={FadeInUp.duration(200)} exiting={FadeOutUp.duration(160)} style={styles.banner}>
        <SheetGlass color={c.sheet} dark={c.dark} />
        <GameMark game={notice.game} size={34} />
        <Text style={styles.text} numberOfLines={2}>
          {words(notice)}
        </Text>
        {notice.kind === 'declined' ? null : <TableButton small tone="main" label={t('play.join')} onPress={open} />}
        <Pressable
          onPress={() => dismissPlayNotice(notice.id)}
          hitSlop={10}
          style={styles.close}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        >
          <Ionicons name="close" size={18} color={c.soft} />
        </Pressable>
      </Animated.View>
    </SafeAreaView>
  );
}

const make = (c: TableColors) => StyleSheet.create({
  wrap: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    width: '94%',
    maxWidth: 480,
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    minHeight: 60,
    borderRadius: Radii.xl,
    overflow: 'hidden',
  },
  text: { ...Typography.callout, color: c.text, flex: 1 },
  close: { width: 28, height: 36, alignItems: 'center', justifyContent: 'center' },
});
