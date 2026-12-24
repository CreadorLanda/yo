import Ionicons from '@expo/vector-icons/Ionicons';
import { isTrackReference, VideoTrack, type TrackReferenceOrPlaceholder } from '@livekit/react-native';
import { useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useLiveLook } from '@/components/live/live-parts';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import { t } from '@/i18n';

const PIP_W = 108;
const PIP_H = 156;

/**
 * The screen live (#577): the host's shared screen fills the stage, their
 * camera floats on top in a window the viewer can drag or hide.
 *
 * The host never sees their own screen here — it would mirror itself
 * forever — but a panel saying it is being shared, with the way to stop.
 */
export function ScreenStage({
  screen,
  camera,
  host,
  isHost,
  sharing,
  onShare,
}: {
  screen?: TrackReferenceOrPlaceholder;
  camera?: TrackReferenceOrPlaceholder;
  host: { id: string; name: string; avatar?: string };
  isHost: boolean;
  sharing: boolean;
  onShare: () => void;
}) {
  const look = useLiveLook();
  const showScreen = !isHost && !!screen && isTrackReference(screen) && !screen.publication.isMuted;
  return (
    <View style={[styles.stage, showScreen && styles.behind]}>
      {showScreen ? (
        <VideoTrack trackRef={screen} style={StyleSheet.absoluteFillObject} objectFit="contain" />
      ) : (
        <View style={styles.center}>
          {isHost ? (
            <>
              <Ionicons name={sharing ? 'phone-portrait' : 'phone-portrait-outline'} size={56} color={look.text} />
              <Text style={[styles.status, { color: look.soft }]}>{sharing ? t('live.screen_sharing') : t('live.screen_not_shared_host')}</Text>
              <Pressable
                onPress={onShare}
                style={[styles.cta, { backgroundColor: sharing ? look.chip : look.main, borderColor: sharing ? look.line : 'transparent' }]}
                accessibilityRole="button"
              >
                <Ionicons name={sharing ? 'stop-circle' : 'share-outline'} size={20} color={sharing ? look.text : look.mainInk} />
                <Text style={[styles.ctaText, { color: sharing ? look.text : look.mainInk }]}>{sharing ? t('live.screen_stop') : t('live.screen_share')}</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Avatar uri={host.avatar} id={host.id} username={host.name} size={96} />
              <Text style={[styles.status, { color: look.soft }]}>{t('live.screen_not_shared')}</Text>
            </>
          )}
        </View>
      )}
      <CameraBubble camera={camera} name={host.name} />
    </View>
  );
}

/** The host's camera over the screen: drag it out of the way, or hide it. */
function CameraBubble({ camera, name }: { camera?: TrackReferenceOrPlaceholder; name: string }) {
  const { width } = useWindowDimensions();
  const [hidden, setHidden] = useState(false);
  const pos = useRef(new Animated.ValueXY({ x: width - PIP_W - Spacing.md, y: 140 })).current;
  const drag = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) + Math.abs(g.dy) > 6,
      onPanResponderGrant: () => {
        pos.extractOffset();
      },
      onPanResponderMove: Animated.event([null, { dx: pos.x, dy: pos.y }], { useNativeDriver: false }),
      onPanResponderRelease: () => pos.flattenOffset(),
    }),
  ).current;

  const video = !!camera && isTrackReference(camera) && !camera.publication.isMuted;
  if (!video) return null;
  if (hidden) {
    return (
      <Pressable
        onPress={() => setHidden(false)}
        style={styles.showCamera}
        accessibilityRole="button"
        accessibilityLabel={t('live.screen_show_camera')}
      >
        <Ionicons name="videocam" size={18} color={CameraColors.onStage} />
      </Pressable>
    );
  }
  return (
    <Animated.View style={[styles.pip, { transform: pos.getTranslateTransform() }]} {...drag.panHandlers}>
      <VideoTrack trackRef={camera} style={StyleSheet.absoluteFillObject} objectFit="cover" />
      <Pressable
        onPress={() => setHidden(true)}
        hitSlop={8}
        style={styles.hide}
        accessibilityRole="button"
        accessibilityLabel={t('live.screen_hide_camera', { name })}
      >
        <Ionicons name="close" size={14} color={CameraColors.onStage} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1 },
  behind: { backgroundColor: CameraColors.stage },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.xl },
  status: { ...Typography.body, textAlign: 'center' },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    height: 48,
    paddingHorizontal: Spacing.xl,
    borderRadius: Radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  ctaText: { ...Typography.bodyStrong },
  pip: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: PIP_W,
    height: PIP_H,
    borderRadius: Radii.md,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: CameraColors.onStageMuted,
    backgroundColor: CameraColors.surface,
  },
  hide: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: CameraColors.scrim,
  },
  showCamera: {
    position: 'absolute',
    right: Spacing.md,
    top: 140,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: CameraColors.scrim,
  },
});
