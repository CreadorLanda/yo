import Ionicons from '@expo/vector-icons/Ionicons';
import { RoomContext } from '@livekit/react-native';
import { router, useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { Room } from 'livekit-client';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LiveBackdrop, LiveGround, RoundBtn, useLiveLook } from '@/components/live/live-parts';
import { LiveStage } from '@/components/live/live-stage';
import { formatDuration, Stat } from '@/components/live/live-tools-sheet';
import { CachedImage } from '@/components/ui/cached-image';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { closeLive, getActiveLive, liveScreenShown, openLive, useActiveLive, type LiveRequest } from '@/data/active-live';
import type { LiveAudience, LiveMode, LiveStats, SeatPolicy } from '@/data/api/lives';
import { appAlert } from '@/data/dialog-store';
import { useLiveRoom } from '@/data/live-room';
import { t } from '@/i18n';

type Params = {
  id: string;
  chat?: string;
  channel?: string;
  title?: string;
  /** A cover just uploaded by the host (going live). */
  cover_id?: string;
  /** The cover of a live being joined, from its preview. */
  cover?: string;
  audience?: string;
  viewers?: string;
  mode?: string;
  seat_policy?: string;
  seats?: string;
};

function requestFrom(p: Params): LiveRequest {
  if (p.id !== 'new') return { id: p.id, cover: p.cover };
  return {
    id: 'new',
    // The cover chosen for it, so the wait is a picture and not a blank (#349).
    cover: p.cover || (p.cover_id ? `/api/media/${p.cover_id}/file` : undefined),
    start: {
      chatId: p.chat,
      channelId: p.channel,
      title: p.title,
      audience: p.audience as LiveAudience | undefined,
      viewerIds: p.viewers ? p.viewers.split(',').filter(Boolean) : undefined,
      mode: p.mode as LiveMode | undefined,
      seatPolicy: p.seat_policy as SeatPolicy | undefined,
      seats: p.seats ? Number(p.seats) || undefined : undefined,
      coverMediaId: p.cover_id || undefined,
    },
  };
}

/**
 * The live's screen. The live itself is not here: `LiveHost`, in the root
 * layout, runs it, so leaving this screen with Back, a swipe or the arrow only
 * shrinks it to a small window. The X is what leaves, or ends it for a host.
 *
 *   /live/new?chat=<id> | ?channel=<id> | (neither, from Stories)
 *             &audience=…&viewers=a,b&title=…   start one (see /live/setup)
 *             &mode=…&seat_policy=…&seats=…
 *   /live/<liveId>                              watch or go back to one
 */
export default function LiveScreen() {
  const params = useLocalSearchParams<Params>();
  const first = useRef(params);
  const navigation = useNavigation();
  const live = useActiveLive();
  const { ended } = useLiveRoom();
  /** The opening this screen belongs to: it closes when that one does. */
  const [mine, setMine] = useState<number | null>(null);

  const back = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  }, []);

  useEffect(() => {
    if (openLive(requestFrom(first.current)) === 'hosting') {
      appAlert(t('live.hosting_title'), t('live.hosting_body'));
      back();
      return;
    }
    const key = getActiveLive()?.key ?? null;
    setMine(key);
    return () => {
      // Nothing to shrink to: it was still opening, or it is over.
      const now = getActiveLive();
      if (now?.key === key && (!now?.grant || now.failure || now.stats)) closeLive();
    };
  }, [back]);

  useFocusEffect(useCallback(() => liveScreenShown(), []));

  // Closed, from here or from anywhere. Asked of the navigator and not kept in
  // state: another live opening over this one must not be what goes back.
  const gone = mine !== null && live?.key !== mine;
  useFocusEffect(
    useCallback(() => {
      if (gone && navigation.isFocused()) back();
    }, [gone, navigation, back]),
  );

  if (!live || live.key !== mine) return <Plain>{null}</Plain>;

  if (live.stats) {
    return (
      <Plain>
        <Summary stats={live.stats} title={live.grant?.live.title || live.grant?.live.host_name || ''} />
      </Plain>
    );
  }
  if (live.failure || ended) {
    return (
      <Plain>
        <Words icon="radio-outline" text={live.failure ?? t('live.ended_already')}>
          <Wide label={t('common.close')} onPress={closeLive} />
        </Words>
      </Plain>
    );
  }
  if (!live.grant || !live.room) {
    return (
      <Plain cover={live.request.cover}>
        <View style={styles.cancel}>
          <RoundBtn icon="close" size={34} label={t('common.cancel')} onPress={closeLive} />
        </View>
        <Words text={live.request.id === 'new' ? t('live.starting') : t('live.connecting')} />
      </Plain>
    );
  }
  return (
    <RoomContext.Provider value={live.room as Room}>
      <LiveStage active={live} grant={live.grant} onMinimize={back} />
    </RoomContext.Provider>
  );
}

/** Before and after the live: the theme's ground, or the cover while it opens. */
function Plain({ cover, children }: { cover?: string; children: ReactNode }) {
  return (
    <LiveGround picture={!!cover}>
      <View style={styles.fill}>
        <LiveBackdrop />
        {cover ? (
          <>
            <CachedImage url={cover} style={StyleSheet.absoluteFillObject} />
            <View style={[StyleSheet.absoluteFillObject, styles.shade]} />
          </>
        ) : null}
        <SafeAreaView style={styles.fill}>{children}</SafeAreaView>
      </View>
      <Bar />
    </LiveGround>
  );
}

function Bar() {
  const { dark } = useLiveLook();
  return <StatusBar style={dark ? 'light' : 'dark'} />;
}

function Words({ icon, text, children }: { icon?: keyof typeof Ionicons.glyphMap; text: string; children?: ReactNode }) {
  const look = useLiveLook();
  return (
    <View style={styles.center}>
      {icon ? <Ionicons name={icon} size={44} color={look.soft} /> : <ActivityIndicator color={look.text} size="large" />}
      <Text style={[styles.words, { color: look.text }]}>{text}</Text>
      {children}
    </View>
  );
}

function Wide({ label, onPress }: { label: string; onPress: () => void }) {
  const look = useLiveLook();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.wide, { backgroundColor: look.main }, pressed && styles.pressed]}
      accessibilityRole="button"
    >
      <Text style={[styles.wideText, { color: look.mainInk }]}>{label}</Text>
    </Pressable>
  );
}

/** What the host sees when it is over: the numbers worth keeping. */
function Summary({ stats, title }: { stats: LiveStats; title: string }) {
  const look = useLiveLook();
  return (
    <>
      <View style={styles.summary}>
        <Text style={[styles.over, { color: look.soft }]}>{t('live.summary_title')}</Text>
        <Text style={[styles.heading, { color: look.text }]} numberOfLines={2}>
          {title}
        </Text>
        <Text style={[styles.words, { color: look.soft }]}>{formatDuration(stats.duration_seconds)}</Text>
        <View style={styles.numbers}>
          <Stat icon="people" value={stats.unique_viewers} label={t('live.stat_unique')} />
          <Stat icon="trending-up" value={stats.peak_viewers} label={t('live.stat_peak')} />
          <View style={styles.line} />
          <Stat icon="heart" value={stats.hearts} label={t('live.stat_hearts')} />
          <Stat icon="chatbubble" value={stats.comments} label={t('live.stat_comments')} />
        </View>
      </View>
      <View style={styles.done}>
        <Wide label={t('common.done')} onPress={closeLive} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  shade: { backgroundColor: 'rgba(0,0,0,0.45)' },
  cancel: { alignItems: 'flex-end', padding: Spacing.md },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.lg, padding: Spacing.xl },
  words: { ...Typography.body, textAlign: 'center' },
  wide: {
    height: 50,
    paddingHorizontal: Spacing.xxl,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wideText: { ...Typography.bodyStrong },
  pressed: { opacity: 0.8 },
  summary: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl, gap: Spacing.sm },
  over: { ...Typography.label },
  heading: { ...Typography.h1, textAlign: 'center' },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.sm, rowGap: Spacing.xs, marginTop: Spacing.xl, width: '100%' },
  /** Breaks the row, so the four numbers sit two by two. */
  line: { width: '100%', height: 0 },
  done: { padding: Spacing.lg },
});
