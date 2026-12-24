import Ionicons from '@expo/vector-icons/Ionicons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet } from 'react-native';

import { Spacing } from '@/constants/theme';
import { setAppAudioMode } from '@/data/audio-mode';
import { ensureLocal, mediaIdFromURL, useCacheState } from '@/data/media-cache';
import { nextPlayState } from '@/data/sticker-audio';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** Only one sticker sound plays at a time: starting one stops the one before. */
let stopCurrent: (() => void) | null = null;

/**
 * The play button on a sticker that has a sound (#462).
 *
 * Nothing plays by itself: not on arrival, not on scroll, not on opening the
 * chat. The file is fetched only when this is pressed. It follows the phone's
 * silent switch, stops when pressed again, when another sticker starts, when
 * the app goes to the background and when the bubble leaves the screen.
 */
export function StickerSoundButton({ uri }: { uri: string }) {
  const { colors } = useTheme();
  const remoteId = mediaIdFromURL(uri);
  const cached = useCacheState(remoteId ?? undefined);
  const source = cached.status === 'ready' ? cached.uri : null;
  const player = useAudioPlayer(source);
  const status = useAudioPlayerStatus(player);
  const [wanted, setWanted] = useState(false);
  const [finished, setFinished] = useState(false);
  const stopRef = useRef<() => void>(() => {});

  const stop = useCallback(() => {
    setWanted(false);
    try {
      player.pause();
      player.seekTo(0);
    } catch {
      /* the player may already be gone */
    }
    // The chat leaves the silent switch ignored for voice notes; give it back.
    void setAppAudioMode({ playsInSilentMode: true }).catch(() => {});
  }, [player]);
  stopRef.current = stop;

  const begin = useCallback(async () => {
    // A sticker's sound follows the silent switch; a voice note does not.
    await setAppAudioMode({ playsInSilentMode: false, allowsRecording: false }).catch(() => {});
    if (stopCurrent && stopCurrent !== stopRef.current) stopCurrent();
    stopCurrent = () => stopRef.current();
    setFinished(false);
    try {
      player.seekTo(0);
      player.play();
    } catch {
      setWanted(false);
    }
  }, [player]);

  // Play once the file is here, if it was asked for.
  useEffect(() => {
    if (wanted && source) void begin();
  }, [wanted, source, begin]);

  useEffect(() => {
    if (status.didJustFinish) {
      setFinished(true);
      stop();
    }
  }, [status.didJustFinish, stop]);

  // Away from the screen or the app: silent.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') stopRef.current();
    });
    return () => {
      sub.remove();
      if (stopCurrent && stopCurrent === stopRef.current) stopCurrent = null;
      stopRef.current();
    };
  }, []);

  const press = () => {
    const action = nextPlayState({ playing: status.playing || wanted, finished });
    if (action === 'stop') {
      stop();
      return;
    }
    if (!source && remoteId) void ensureLocal(remoteId, { mime: 'audio/mp4' });
    setWanted(true);
  };

  const active = status.playing || (wanted && !source);
  return (
    <Pressable
      onPress={press}
      hitSlop={8}
      style={[styles.btn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
      accessibilityRole="button"
      accessibilityLabel={t(active ? 'stickers.sound_stop' : 'stickers.sound_play')}
    >
      <Ionicons name={active ? 'stop' : 'volume-high'} size={14} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    position: 'absolute',
    right: Spacing.xs,
    bottom: Spacing.xs,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
