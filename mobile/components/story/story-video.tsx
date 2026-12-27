import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { getAccessToken } from '@/data/api/client';
import { mediaFileURL } from '@/data/api/media';
import { ensureLocal, mediaIdFromURL, useCacheState } from '@/data/media-cache';
import { chooseVideoMode, posterPath, streamHeaders } from '@/data/video-stream-policy';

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
  contentFit = 'cover',
  style,
  onReady,
  onExpired,
}: {
  url: string;
  /** This story is the one on screen. */
  active: boolean;
  /** Held by a long press or an open sheet. */
  paused: boolean;
  /** The viewer's mute, or a song on the story that stands in for the clip's sound. */
  muted?: boolean;
  contentFit?: 'cover' | 'contain';
  style?: StyleProp<ViewStyle>;
  /** Fired once the file is local and playback can start. */
  onReady?: () => void;
  /** The server no longer has the file: the story is gone too. */
  onExpired?: () => void;
}) {
  // Server bytes are authenticated, so the player cannot be handed a bare URL:
  // either the cached local file, or the server URL with the login in the
  // headers (see video-stream-policy). The cover while it loads is the poster
  // the server made, when there is one.
  const mediaId = mediaIdFromURL(url);
  const cache = useCacheState(mediaId ?? undefined);
  const [token, setToken] = useState<string | null>(null);
  const [streamFailed, setStreamFailed] = useState(false);
  const [firstFrame, setFirstFrame] = useState(false);

  useEffect(() => {
    let alive = true;
    void getAccessToken().then((t) => alive && setToken(t));
    return () => {
      alive = false;
    };
  }, [mediaId]);

  // A new video starts without a first frame.
  useEffect(() => {
    setFirstFrame(false);
    setStreamFailed(false);
  }, [url]);

  // Which video started from the server, so nothing swaps its source midway.
  const [streamingUrl, setStreamingUrl] = useState<string | null>(null);
  const mode = chooseVideoMode({
    cacheReady: cache.status === 'ready',
    hasToken: !!token,
    streamFailed,
    streaming: streamingUrl === url,
  });
  useEffect(() => {
    if (mode === 'stream') setStreamingUrl(url);
  }, [mode, url]);
  const expired = cache.status === 'failed' && cache.reason === 'expired';
  useEffect(() => {
    if (expired) onExpired?.();
    // Once per expiry, not on every new callback identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expired]);
  // Only a failed stream goes to the cache; streaming itself downloads nothing.
  useEffect(() => {
    if (mediaId && mode === 'cache') void ensureLocal(mediaId);
  }, [mediaId, mode]);

  const source = useMemo(() => {
    if (mode === 'local' && cache.status === 'ready') return cache.uri;
    if (mode === 'stream' && token) return { uri: mediaFileURL(url), headers: streamHeaders(token) };
    return null;
  }, [mode, cache, token, url]);
  const poster = posterPath(url);

  const player = useVideoPlayer(source, (p) => {
    p.loop = true;
    p.muted = muted;
  });

  useEffect(() => {
    player.muted = muted;
  }, [muted, player]);

  // A stream that cannot be read (the login ran out, the network dropped):
  // fall back to downloading the file.
  useEffect(() => {
    if (mode !== 'stream') return;
    const sub = player.addListener('statusChange', ({ status }) => {
      if (status === 'error') setStreamFailed(true);
    });
    return () => sub.remove();
  }, [player, mode]);

  // Ready once the picture is there: at once for a cached file, at the first
  // frame for a stream, so a story's timer does not run over a black screen.
  const ready = source != null && (mode === 'local' || firstFrame);
  useEffect(() => {
    if (ready) onReady?.();
  }, [ready, onReady]);

  useEffect(() => {
    if (!source) return;
    if (active && !paused) player.play();
    else player.pause();
  }, [source, active, paused, player]);

  // Rewind when the story leaves the screen, so coming back to it starts at
  // the beginning rather than wherever it happened to stop.
  useEffect(() => {
    if (!active && source) {
      player.pause();
      player.currentTime = 0;
    }
  }, [active, source, player]);

  if (!source && !(poster && token)) return null;

  return (
    <View style={[StyleSheet.absoluteFill, style]} pointerEvents="none">
      {!firstFrame && mode !== 'local' && poster && token ? (
        <Image
          source={{ uri: mediaFileURL(poster), headers: streamHeaders(token) }}
          style={StyleSheet.absoluteFill}
          contentFit={contentFit}
        />
      ) : null}
      {source ? (
        <VideoView
          player={player}
          // The size is said out loud: in a browser a video left to its edges
          // is drawn as large as its file.
          style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
          contentFit={contentFit}
          // It is drawn as part of the page. The other kind has a surface of its
          // own, which does not fade, turn or round its corners with the rest.
          surfaceType="textureView"
          nativeControls={false}
          allowsFullscreen={false}
          allowsPictureInPicture={false}
          onFirstFrameRender={() => setFirstFrame(true)}
        />
      ) : null}
    </View>
  );
}
