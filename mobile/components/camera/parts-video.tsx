import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet } from 'react-native';

import type { ReelPart } from '@/data/reel-parts';

/** The parts of a reel in a row, each as fast as it is going to be, and then all over again. */
export function PartsVideo({ parts, muted }: { parts: readonly ReelPart[]; muted: boolean }) {
  const at = useRef(0);
  const player = useVideoPlayer(parts[0].uri, (p) => {
    p.muted = muted;
    p.playbackRate = parts[0].speed;
    p.play();
  });
  useEffect(() => {
    player.muted = muted;
  }, [muted, player]);

  useEffect(() => {
    let here = true;
    const ended = player.addListener('playToEnd', () => {
      at.current = (at.current + 1) % parts.length;
      const part = parts[at.current];
      const go = () => {
        if (!here) return;
        player.playbackRate = part.speed;
        player.play();
      };
      if (parts.length === 1) {
        player.currentTime = 0;
        go();
      } else void player.replaceAsync(part.uri).then(go, () => {});
    });
    return () => {
      here = false;
      ended.remove();
    };
  }, [parts, player]);

  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setForeground(s === 'active'));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (foreground) player.play();
    else player.pause();
  }, [foreground, player]);

  return (
    <VideoView
      player={player}
      style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
      contentFit="cover"
      nativeControls={false}
      allowsFullscreen={false}
      allowsPictureInPicture={false}
      surfaceType="textureView"
      pointerEvents="none"
    />
  );
}
