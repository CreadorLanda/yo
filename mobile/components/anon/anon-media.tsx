import Ionicons from '@expo/vector-icons/Ionicons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { AnonMessage } from '@/data/api/anon';
import { anonMediaLocal } from '@/data/anon-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

const MAX_W = 240;

/**
 * An attachment in an anonymous message. Fetched with the session into a
 * cache file that is deleted when the message expires.
 */
export function AnonMedia({ message }: { message: AnonMessage }) {
  const { colors } = useTheme();
  const [uri, setUri] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const media = message.media;

  useEffect(() => {
    let alive = true;
    void anonMediaLocal(message).then((u) => {
      if (!alive) return;
      if (u) setUri(u);
      else setFailed(true);
    });
    return () => {
      alive = false;
    };
  }, [message]);

  if (!media) return null;
  const ratio = media.width && media.height ? media.height / media.width : 0.75;
  const box = { width: MAX_W, height: Math.min(MAX_W * ratio, 320) };

  if (failed) {
    return (
      <View style={[styles.failed, { backgroundColor: colors.surfaceMuted }]}>
        <Ionicons name="alert-circle-outline" size={18} color={colors.textMuted} />
        <Text style={[styles.failedText, { color: colors.textMuted }]}>{t('anon_conv.media_failed')}</Text>
      </View>
    );
  }
  if (!uri) {
    return (
      <View style={[styles.loading, media.kind === 'audio' ? styles.audio : box, { backgroundColor: colors.surfaceMuted }]}>
        <ActivityIndicator color={colors.textMuted} />
      </View>
    );
  }
  if (media.kind === 'image') {
    return <Image source={{ uri }} style={[box, styles.radius]} contentFit="cover" accessibilityIgnoresInvertColors />;
  }
  if (media.kind === 'video') return <AnonVideo uri={uri} style={box} />;
  return <AnonAudio uri={uri} durationMs={media.duration_ms} />;
}

function AnonVideo({ uri, style }: { uri: string; style: { width: number; height: number } }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
  });
  return <VideoView player={player} style={[style, styles.radius]} nativeControls contentFit="cover" />;
}

function AnonAudio({ uri, durationMs }: { uri: string; durationMs?: number }) {
  const { colors } = useTheme();
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);
  const total = Math.round((status.duration || (durationMs ?? 0) / 1000) || 0);
  const shown = status.playing ? Math.round(status.currentTime) : total;
  const toggle = () => {
    if (status.playing) {
      player.pause();
      return;
    }
    if (status.didJustFinish || (status.duration > 0 && status.currentTime >= status.duration)) {
      void player.seekTo(0);
    }
    player.play();
  };
  return (
    <Pressable
      onPress={toggle}
      style={[styles.audio, { backgroundColor: colors.surfaceMuted }]}
      accessibilityRole="button"
      accessibilityLabel={t('anon_conv.record')}
    >
      <Ionicons name={status.playing ? 'pause' : 'play'} size={22} color={colors.primary} />
      <Text style={[styles.audioTime, { color: colors.text }]}>
        {`${Math.floor(shown / 60)}:${String(shown % 60).padStart(2, '0')}`}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  radius: { borderRadius: Radii.md },
  loading: { alignItems: 'center', justifyContent: 'center', borderRadius: Radii.md },
  failed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    padding: Spacing.sm,
    borderRadius: Radii.md,
  },
  failedText: { ...Typography.caption },
  audio: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.pill,
    minWidth: 140,
  },
  audioTime: { ...Typography.label },
});
