import Ionicons from '@expo/vector-icons/Ionicons';
import {
  isTrackReference,
  useLocalParticipant,
  useSpeakingParticipants,
  useTracks,
  VideoTrack,
} from '@livekit/react-native';
import { router } from 'expo-router';
import { Track } from 'livekit-client';
import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useKeyboardState } from 'react-native-keyboard-controller';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LiveGround, Speaking, useLiveLook } from '@/components/live/live-parts';
import { endLiveAsking } from '@/components/live/end-live';
import { Avatar } from '@/components/ui/avatar';
import { SheetGlass } from '@/components/ui/sheet-glass';
import { Text } from '@/components/ui/text';
import { Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useActiveCall } from '@/data/active-call';
import { closeLive, type ActiveLive } from '@/data/active-live';
import type { LiveGrant } from '@/data/api/lives';
import { appAlert } from '@/data/dialog-store';
import { isInCall } from '@/data/incoming-call';
import { useLiveRoom } from '@/data/live-room';
import { useLiveViewers } from '@/data/live-store';
import { clampTo, miniBounds, restAt } from '@/data/mini-window';
import { withAlpha } from '@/data/theme-model';
import { t } from '@/i18n';

const WITH_PICTURE = { width: 124, height: 188 };
const WITHOUT = { width: 248, height: 68 };
/** Clear of the tab bar and of the box where messages are written. */
const ABOVE_BARS = 92;
const SPRING = { damping: 22, stiffness: 240, mass: 0.7 };

/**
 * The live while the person is elsewhere in the app: their picture, or for a
 * voice room who is talking. A tap opens it again, a drag moves it, and it stays
 * out of the way of the keyboard. The X leaves; a host is asked first, since for
 * them it ends the live for everyone.
 */
export function MiniLive({ live, grant }: { live: ActiveLive; grant: LiveGrant }) {
  const call = useActiveCall();
  // Over a call it would cover the call's own buttons. The live is silent then.
  if (call?.onScreen) return null;
  return <Mini live={live} grant={grant} />;
}

function Mini({ live, grant }: { live: ActiveLive; grant: LiveGrant }) {
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const keyboard = useKeyboardState((s) => (s.isVisible ? s.height : 0));
  const host = grant.live.host_id;
  const cameras = useTracks([Track.Source.Camera]);
  const screens = useTracks([Track.Source.ScreenShare]);
  const shows = (tr: (typeof cameras)[number]) => isTrackReference(tr) && !tr.publication.isMuted;
  // The host never sees their own screen: it would show itself for ever.
  const shared = grant.host ? undefined : screens.find(shows);
  const picture = shared ?? cameras.find((tr) => tr.participant.identity === host && shows(tr)) ?? cameras.find(shows);

  const size = picture ? WITH_PICTURE : WITHOUT;
  const bounds = useMemo(
    () => miniBounds(screen, size, { ...insets, bottom: Math.max(insets.bottom, keyboard) + ABOVE_BARS }),
    [screen, size, insets, keyboard],
  );
  // On the left: the lists keep their round buttons on the right.
  const x = useSharedValue(bounds.minX);
  const y = useSharedValue(bounds.maxY);
  const from = useSharedValue({ x: 0, y: 0 });
  // The keyboard, a turned screen or a camera coming on changes what fits.
  useEffect(() => {
    const right = x.value > (bounds.minX + bounds.maxX) / 2;
    x.value = withSpring(right ? bounds.maxX : bounds.minX, SPRING);
    y.value = withSpring(clampTo(y.value, bounds.minY, bounds.maxY), SPRING);
  }, [bounds, x, y]);
  const drag = Gesture.Pan()
    .minDistance(6)
    .onStart(() => {
      from.value = { x: x.value, y: y.value };
    })
    .onUpdate((e) => {
      x.value = clampTo(from.value.x + e.translationX, bounds.minX, bounds.maxX);
      y.value = clampTo(from.value.y + e.translationY, bounds.minY, bounds.maxY);
    })
    .onEnd((e) => {
      const rest = restAt({ x: x.value, y: y.value }, { x: e.velocityX, y: e.velocityY }, bounds);
      x.value = withSpring(rest.x, SPRING);
      y.value = withSpring(rest.y, SPRING);
    });
  const place = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }] }));

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <GestureDetector gesture={drag}>
        <Animated.View style={[styles.window, Shadows.md, size, place]}>
          <LiveGround picture={!!picture}>
            {picture && isTrackReference(picture) ? (
              <VideoTrack trackRef={picture} style={StyleSheet.absoluteFillObject} objectFit="cover" zOrder={1} />
            ) : null}
            <Inside live={live} grant={grant} picture={!!picture} />
          </LiveGround>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

function Inside({ live, grant, picture }: { live: ActiveLive; grant: LiveGrant; picture: boolean }) {
  const look = useLiveLook();
  const state = useLiveRoom();
  const viewers = useLiveViewers(grant.live.id, grant.live.viewers);
  const { localParticipant, isMicrophoneEnabled } = useLocalParticipant();
  const speaking = useSpeakingParticipants();
  const publisher = grant.host || state.myStage === 'on';

  // Whoever is talking, or the host while nobody is.
  const talking = speaking[0];
  const face =
    talking && talking.identity !== grant.live.host_id
      ? { id: talking.identity, name: talking.name ?? '', uri: state.members.find((m) => m.user_id === talking.identity)?.avatar_url }
      : { id: grant.live.host_id, name: grant.live.host_name, uri: grant.live.host_avatar };

  const open = () => router.push(`/live/${grant.live.id}`);
  const leave = () => (grant.host ? endLiveAsking(live, open) : closeLive());
  const toggle = () => {
    if (!isMicrophoneEnabled && isInCall()) {
      appAlert(t('live.in_call_title'), t('live.in_call_body'));
      return;
    }
    void localParticipant
      .setMicrophoneEnabled(!isMicrophoneEnabled)
      .catch(() => appAlert(t('live.mic_failed'), t('call.camera_permission')));
  };

  const close = (
    <Small icon="close" label={grant.host ? t('live.end') : t('live.leave')} onPress={leave} />
  );
  const mic = publisher ? (
    <Small
      icon={isMicrophoneEnabled ? 'mic' : 'mic-off'}
      label={isMicrophoneEnabled ? t('call.mute') : t('call.unmute')}
      off={!isMicrophoneEnabled}
      onPress={toggle}
    />
  ) : null;
  const status = live.lost ? t('live.reconnecting_short') : t('live.watching', { count: viewers });
  const label = `${t('live.return')}. ${grant.live.host_name}. ${status}`;

  if (picture) {
    return (
      <>
        <Pressable style={StyleSheet.absoluteFill} onPress={open} accessibilityRole="button" accessibilityLabel={label} />
        <View style={styles.over} pointerEvents="box-none">
          <View style={[styles.onAir, { backgroundColor: look.live }]} pointerEvents="none">
            <Text style={[styles.onAirText, { color: look.liveInk }]}>{t('live.badge')}</Text>
          </View>
          {close}
        </View>
        <View style={[styles.over, styles.bottom]} pointerEvents="box-none">
          <View style={[styles.count, { backgroundColor: look.chip }]} pointerEvents="none">
            <Ionicons name={live.lost ? 'cloud-offline-outline' : 'eye'} size={12} color={look.text} />
            <Text style={[styles.countText, { color: look.text }]}>{viewers}</Text>
          </View>
          {mic}
        </View>
      </>
    );
  }

  return (
    <View style={[styles.bar, { borderColor: withAlpha(look.text, 0.2) }]}>
      <SheetGlass color={look.sheet} />
      <Pressable style={styles.barMain} onPress={open} accessibilityRole="button" accessibilityLabel={label}>
        <View style={styles.face}>
          <Speaking on={!!talking} size={48} />
          <Avatar uri={face.uri} id={face.id} username={face.name} size={40} />
        </View>
        <View style={styles.barText}>
          <Text style={[styles.barName, { color: look.text }]} numberOfLines={1}>
            {grant.live.title || grant.live.host_name}
          </Text>
          <View style={styles.barLine}>
            <View style={[styles.dot, { backgroundColor: look.live }]} />
            <Text style={[styles.barSub, { color: look.soft }]} numberOfLines={1}>
              {status}
            </Text>
          </View>
        </View>
      </Pressable>
      {mic}
      {close}
    </View>
  );
}

function Small({
  icon,
  label,
  onPress,
  off,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  off?: boolean;
}) {
  const look = useLiveLook();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.small, { backgroundColor: off ? look.off : look.picture ? look.chip : look.chipOn }, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={16} color={off ? look.offInk : look.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  window: { position: 'absolute', left: 0, top: 0, borderRadius: Radii.xl, overflow: 'hidden', elevation: 0 },
  over: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.sm,
  },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  onAir: { borderRadius: Radii.sm, paddingHorizontal: Spacing.sm, paddingVertical: 2 },
  onAirText: { ...Typography.micro, fontWeight: '700' },
  count: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 28, paddingHorizontal: Spacing.sm, borderRadius: Radii.pill },
  countText: { ...Typography.micro, fontVariant: ['tabular-nums'] },
  small: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
  bar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingRight: Spacing.md,
    borderRadius: Radii.xl,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  barMain: { flex: 1, height: '100%', flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingLeft: Spacing.sm },
  face: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  barText: { flex: 1 },
  barName: { ...Typography.label },
  barLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  barSub: { ...Typography.micro, flexShrink: 1 },
});
