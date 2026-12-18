import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ensureLocal, mediaIdFromURL, useCacheState } from '@/data/media-cache';

/**
 * Video playback inside the story viewer.
 *
 * A video story used to render its cover with a play badge on top, and the
 * badge did nothing — it advertised a player that did not exist. The cover
 * is still shown underneath while the file downloads, so the frame is never
 * blank, but the badge is gone: nothing here is tappable, because a story
 * plays on its own.
 *
 * Plays with its sound unless `muted`. It used to be forced silent with no
 * way to turn the sound on, so on iOS a video story never made a sound.
 * expo-video moves the iOS audio session to playback while it outputs sound,
 * so the ring/silent switch does not mute it.
 */
export function StoryVideo({
  url,
  active,
  paused,
  muted = false,
  style,
  onReady,
}: {
  url: string;
  /** This story is the one on screen. */
  active: boolean;
  /** Held by a long press or an open sheet. */
  paused: boolean;
  /** The viewer's mute, or a song on the story that stands in for the clip's sound. */
  muted?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Fired once the file is local and playback can start. */
  onReady?: () => void;
}) {
  // Server bytes are authenticated, so nothing can be handed to VideoView as
  // a URL — it has to be resolved to a local file first.
  const mediaId = mediaIdFromURL(url);
  const cache = useCacheState(mediaId ?? undefined);
  const localUri = cache.status === 'ready' ? cache.uri : null;

  useEffect(() => {
    if (mediaId) void ensureLocal(mediaId);
  }, [mediaId]);

  const player = useVideoPlayer(localUri, (p) => {
    p.loop = true;
    p.muted = muted;
  });

  useEffect(() => {
    player.muted = muted;
  }, [muted, player]);

  useEffect(() => {
    if (!localUri) return;
    onReady?.();
    if (active && !paused) player.play();
    else player.pause();
  }, [localUri, active, paused, player, onReady]);

  // Rewind when the story leaves the screen, so coming back to it starts at
  // the beginning rather than wherever it happened to stop.
  useEffect(() => {
    if (!active && localUri) {
      player.pause();
      player.currentTime = 0;
    }
  }, [active, localUri, player]);

  if (!localUri) return null;

  return (
    <View style={[StyleSheet.absoluteFill, style]} pointerEvents="none">
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls={false}
        allowsFullscreen={false}
        allowsPictureInPicture={false}
      />
    </View>
  );
}
