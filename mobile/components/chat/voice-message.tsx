import Ionicons from '@expo/vector-icons/Ionicons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { formatSpeed, nextSpeed } from '@/components/chat/speed-control';
import { Radii, Typography } from '@/constants/theme';
import { bubbleInk } from '@/data/bubble-ink';
import { ensureLocal, mediaIdFromURL, useCacheState } from '@/data/media-cache';
import type { MediaAttachment } from '@/data/mock';
import { useTheme } from '@/hooks/use-theme';
import { isInCall } from '@/data/incoming-call';
import { t } from '@/i18n';

const BARS = 30;

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

/**
 * A voice note: play, how far it has got, and its length, with the time of the
 * message on the same line. The speed button only shows once it is playing:
 * before that there is nothing to speed up.
 */
export function VoiceMessage({
  uri,
  mediaKey,
  mime,
  durationSec,
  mine,
  meta,
}: {
  uri: string;
  mediaKey?: MediaAttachment['key'];
  mime?: string;
  durationSec: number;
  mine: boolean;
  /** The message's time, when nothing is written under the recording. */
  meta?: ReactNode;
}) {
  const { colors, chat } = useTheme();
  const ink = bubbleInk(colors, chat, mine);

  // Audio has to go through the cache like every other attachment.
  //
  // Handing the remote URL straight to the player looks like it works — the
  // player accepts any string — but /api/media/:id/file needs an
  // Authorization header the player never sends, and the bytes behind it are
  // ciphertext. Locally recorded notes are already a file:// path and play
  // as they are; only fetched ones need resolving.
  const remoteId = uri.startsWith('file://') ? null : mediaIdFromURL(uri);
  const cached = useCacheState(remoteId ?? undefined);
  useEffect(() => {
    if (remoteId) void ensureLocal(remoteId, { key: mediaKey, mime: mime ?? 'audio/mp4' });
  }, [remoteId, mediaKey, mime]);

  const source = remoteId ? (cached.status === 'ready' ? cached.uri : null) : uri;
  const player = useAudioPlayer(source, {
    // Heard in the middle of a call: as it ended it would turn off the sound of the call too (iPhone).
    keepAudioSessionActive: isInCall(),
  });
  const status = useAudioPlayerStatus(player);

  // Playback rate persists across pause/resume for this bubble.
  const [rate, setRate] = useState(1);
  useEffect(() => {
    player.setPlaybackRate(rate);
  }, [rate, player]);

  const total = status.duration && status.duration > 0 ? status.duration : durationSec || 1;
  const elapsed = status.currentTime;
  const playing = status.playing;
  const progress = total > 0 ? Math.min(1, elapsed / total) : 0;

  useEffect(() => {
    if (status.didJustFinish) {
      player.seekTo(0);
      player.pause();
    }
  }, [status.didJustFinish, player]);

  const toggle = () => {
    if (playing) {
      player.pause();
    } else {
      if (status.didJustFinish || elapsed >= total - 0.05) player.seekTo(0);
      player.play();
    }
  };

  // The shape is the same for every play of a note, and different between two.
  const bars = useMemo(() => {
    let seed = 7;
    for (const c of uri) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
    return Array.from({ length: BARS }, (_, i) => {
      const a = Math.abs(Math.sin(i * 1.7 + (seed % 13)) * Math.cos(i * 0.55 + (seed % 7)));
      return 4 + a * 18;
    });
  }, [uri]);

  const started = playing || elapsed > 0;

  return (
    <View style={styles.note}>
      <Pressable
        onPress={toggle}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={playing ? t('chat.voice_pause') : t('chat.voice_play')}
        style={({ pressed }) => [
          styles.play,
          { backgroundColor: mine ? ink.fillStrong : ink.accent },
          pressed && styles.pressed,
        ]}
      >
        <Ionicons
          name={playing ? 'pause' : 'play'}
          size={20}
          color={mine ? ink.text : ink.onAccent}
          style={playing ? undefined : styles.playNudge}
        />
      </Pressable>
      <View style={styles.body}>
        <View style={styles.wave}>
          {bars.map((h, i) => (
            <View
              key={i}
              style={[
                styles.bar,
                { height: h, backgroundColor: started && i / BARS <= progress ? ink.accent : ink.line },
              ]}
            />
          ))}
        </View>
        <View style={styles.under}>
          <Text style={[styles.time, { color: ink.soft }]}>{clock(started ? elapsed : total)}</Text>
          {/* Tap cycles the rate; long-press drops straight back to 1x. */}
          {started || rate !== 1 ? (
            <Pressable
              onPress={() => setRate((r) => nextSpeed(r))}
              onLongPress={() => setRate(1)}
              hitSlop={10}
              style={[styles.speed, { backgroundColor: ink.fill }]}
              accessibilityRole="button"
              accessibilityLabel={t('viewer.faster')}
            >
              <Text style={[styles.speedText, { color: ink.text }]}>{formatSpeed(rate)}</Text>
            </Pressable>
          ) : null}
          <View style={styles.gap} />
          {meta}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  note: { flexDirection: 'row', alignItems: 'center', gap: 10, width: 236, paddingTop: 2 },
  play: { width: 42, height: 42, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  // A triangle looks off-centre when it is centred.
  playNudge: { marginLeft: 2 },
  pressed: { opacity: 0.7 },
  body: { flex: 1, gap: 2 },
  wave: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 24 },
  bar: { flex: 1, borderRadius: Radii.pill },
  under: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 18 },
  gap: { flex: 1 },
  time: { ...Typography.micro, fontVariant: ['tabular-nums'] },
  speed: { paddingHorizontal: 7, paddingVertical: 1, borderRadius: Radii.pill },
  speedText: { ...Typography.micro, fontWeight: '700' },
});
