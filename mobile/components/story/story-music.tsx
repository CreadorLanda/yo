import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer, useAudioPlayerStatus, type AudioPlayer, type AudioStatus } from 'expo-audio';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import { setAppAudioMode } from '@/data/audio-mode';
import { ensureLocal, mediaIdFromURL, useCacheState } from '@/data/media-cache';
import type { StoryMusic } from '@/data/story-music';
import { t } from '@/i18n';

/**
 * Plays `windowMs` of a track from `startMs`, over and over, while `active`.
 *
 * Becoming active, or the window moving, starts again from the top of the
 * window; `paused` holds it where it is, so letting go of a long press picks
 * the song up mid-phrase rather than from the start.
 */
export function useMusicLoop(
  uri: string | null,
  startMs: number,
  windowMs: number,
  active: boolean,
  paused = false,
): { player: AudioPlayer; status: AudioStatus; loaded: boolean } {
  const player = useAudioPlayer(uri, { updateInterval: 100 });
  const status = useAudioPlayerStatus(player);
  const loaded = !!uri && status.isLoaded;

  useEffect(() => {
    // The ring/silent switch on an iPhone mutes everything that does not ask
    // otherwise; music the person chose to put on a story should play.
    setAppAudioMode({ playsInSilentMode: true }).catch(() => {});
  }, []);

  useEffect(() => {
    if (loaded && active) void player.seekTo(startMs / 1000);
  }, [loaded, active, startMs, player]);

  // Quiet while the app is behind something else — the system file picker
  // included, which is where the song was just chosen: a play() sent while
  // the app was hidden was dropped, and the song sat silent on return.
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setForeground(s === 'active'));
    return () => sub.remove();
  }, []);

  const shouldPlay = active && !paused && foreground;
  useEffect(() => {
    if (!loaded) return;
    if (shouldPlay) player.play();
    else player.pause();
  }, [loaded, shouldPlay, player]);

  // The end of the window, or of a track shorter than the window, goes back
  // to the start of the window.
  const endMs = startMs + windowMs;
  const atEnd = loaded && (status.didJustFinish || status.currentTime * 1000 >= endMs);
  useEffect(() => {
    if (!atEnd || !active) return;
    void player.seekTo(startMs / 1000).then(() => {
      if (shouldPlay) player.play();
    });
  }, [atEnd, active, shouldPlay, startMs, player]);

  return { player, status, loaded };
}

// Muting one story mutes the next, music and a video's own sound alike:
// someone who turned it off in a waiting room does not want each story to
// start blaring again. On by default; nothing persists across launches.
let musicMuted = false;
const mutedListeners = new Set<() => void>();
export function setStoryMusicMuted(muted: boolean): void {
  if (musicMuted === muted) return;
  musicMuted = muted;
  mutedListeners.forEach((l) => l());
}
export function toggleStoryMusicMuted(): void {
  musicMuted = !musicMuted;
  mutedListeners.forEach((l) => l());
}
export function useStoryMusicMuted(): boolean {
  return useSyncExternalStore(
    (l) => {
      mutedListeners.add(l);
      return () => mutedListeners.delete(l);
    },
    () => musicMuted,
  );
}

/** Three bars that dance while the music plays and rest when it does not. */
function Equalizer({ playing, color = CameraColors.onStage }: { playing: boolean; color?: string }) {
  return (
    <View style={styles.eq}>
      {[0, 1, 2].map((i) => (
        <EqBar key={i} index={i} playing={playing} color={color} />
      ))}
    </View>
  );
}

const EQ_REST = [0.45, 0.8, 0.6];
function EqBar({ index, playing, color }: { index: number; playing: boolean; color: string }) {
  const level = useSharedValue(EQ_REST[index]);
  useEffect(() => {
    if (!playing) {
      cancelAnimation(level);
      level.value = withTiming(EQ_REST[index] * 0.6, { duration: 200 });
      return;
    }
    const d = 260 + index * 90;
    const ease = { duration: d, easing: Easing.inOut(Easing.quad) };
    level.value = withDelay(
      index * 70,
      withRepeat(withSequence(withTiming(1, ease), withTiming(0.3, ease)), -1, true),
    );
    return () => cancelAnimation(level);
  }, [playing, index, level]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: level.value }] }));
  return <Animated.View style={[styles.eqBar, { backgroundColor: color }, style]} />;
}

/**
 * The track on a story: a pill with the song's name and a little equalizer.
 * In the composer it opens the music editor; in the viewer it mutes.
 */
export function StoryMusicChip({
  title,
  playing,
  trailing,
  onPress,
  accessibilityLabel,
  style,
}: {
  title: string;
  playing: boolean;
  trailing?: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      style={({ pressed }) => [styles.chip, pressed && { opacity: 0.8 }, style]}
    >
      <View style={styles.disc}>
        <Equalizer playing={playing} />
      </View>
      <Text style={styles.chipTitle} numberOfLines={1}>
        {title || t('stories.music_untitled')}
      </Text>
      {trailing ? <Ionicons name={trailing} size={14} color={CameraColors.onStageMuted} /> : null}
    </Pressable>
  );
}

/** The music under a story in the viewer, and its chip, which mutes it. */
export function StoryMusicPlayer({
  music,
  durationSec,
  active,
  paused,
  style,
}: {
  music: StoryMusic;
  durationSec: number;
  active: boolean;
  paused: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  // Server bytes are authenticated: resolved to a local file first, as video is.
  const mediaId = mediaIdFromURL(music.url);
  const cache = useCacheState(mediaId ?? undefined);
  const localUri = cache.status === 'ready' ? cache.uri : null;
  useEffect(() => {
    if (mediaId) void ensureLocal(mediaId);
  }, [mediaId]);

  const muted = useStoryMusicMuted();
  const { player, status } = useMusicLoop(localUri, music.startMs, Math.max(1, durationSec) * 1000, active, paused);
  useEffect(() => {
    player.muted = muted;
  }, [player, muted]);

  // A line of the header, not a sticker: no box, the same weight as the time
  // beside the name, and a shadow so it reads on a white photo.
  return (
    <Pressable
      onPress={toggleStoryMusicMuted}
      hitSlop={{ top: 6, bottom: 10, left: 6, right: 12 }}
      accessibilityRole="button"
      accessibilityLabel={muted ? t('stories.music_unmute') : t('stories.music_mute')}
      style={({ pressed }) => [styles.line, pressed && { opacity: 0.7 }, style]}
    >
      <Equalizer playing={status.playing && !muted} />
      <Text style={styles.lineTitle} numberOfLines={1}>
        {music.title || t('stories.music_untitled')}
      </Text>
      <Ionicons
        name={muted ? 'volume-mute' : 'volume-medium'}
        size={13}
        color={muted ? CameraColors.onStageFaint : CameraColors.onStageMuted}
        style={styles.lineShadow}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.sm,
    maxWidth: 260,
    paddingLeft: Spacing.xs,
    paddingRight: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Radii.pill,
    backgroundColor: CameraColors.control,
  },
  disc: {
    width: 24,
    height: 24,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: CameraColors.controlActive,
  },
  chipTitle: { ...Typography.label, color: CameraColors.onStage, flexShrink: 1 },
  line: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, maxWidth: '100%' },
  lineTitle: {
    ...Typography.micro,
    color: CameraColors.onStage,
    flexShrink: 1,
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  lineShadow: {
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  eq: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 12 },
  eqBar: { width: 2.5, height: 12, borderRadius: 2 },
});
