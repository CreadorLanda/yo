import Ionicons from '@expo/vector-icons/Ionicons';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
} from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SheetGlass } from '@/components/ui/sheet-glass';
import { Text } from '@/components/ui/text';
import { CachedImage } from '@/components/ui/cached-image';
import { SheetModal } from '@/components/ui/sheet';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { uploadMedia } from '@/data/api/media';
import { clearStickerAudio, setStickerAudio, type StickerDTO } from '@/data/api/stickers';
import { setAppAudioMode } from '@/data/audio-mode';
import { useHoldCapture } from '@/data/capture-hold';
import { readFileBytes } from '@/data/file-bytes';
import { STICKER_AUDIO_MAX_MS, checkRecording } from '@/data/sticker-audio';
import { refreshStickerPacks } from '@/data/sticker-store';
import { useLast } from '@/hooks/use-last';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

type Phase = 'idle' | 'recording' | 'recorded' | 'saving';

/** Asked to close and not doing it: the sheet comes back up by itself. */
const stay = () => {};

/**
 * Add, listen to or remove the sound of one of your stickers (#462).
 *
 * Record up to six seconds, listen to it, and only then save: nothing is
 * uploaded until you press Save, and nothing plays until you press play.
 */
export function StickerSoundSheet({
  sticker: asked,
  onClose,
}: {
  sticker: StickerDTO | null;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [phase, setPhase] = useState<Phase>('idle');
  useHoldCapture('microphone', phase === 'recording');
  const [clip, setClip] = useState<{ uri: string; durationMs: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const startedAt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const player = useAudioPlayer(clip?.uri ?? null);
  const status = useAudioPlayerStatus(player);

  const sticker = useLast(asked);
  const stickerId = asked?.id;
  useEffect(() => {
    // A different sticker, or closed: nothing carries over.
    setPhase('idle');
    setClip(null);
    setError(null);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [stickerId]);

  if (!sticker) return null;

  const stopRecording = async () => {
    if (timer.current) clearTimeout(timer.current);
    const durationMs = Date.now() - startedAt.current;
    try {
      await recorder.stop();
      await setAppAudioMode({ allowsRecording: false, playsInSilentMode: true });
    } catch {
      /* the recorder may have stopped itself */
    }
    const uri = recorder.uri;
    if (!uri) {
      setPhase('idle');
      setError(t('stickers.sound_failed'));
      return;
    }
    setClip({ uri, durationMs: Math.min(durationMs, STICKER_AUDIO_MAX_MS) });
    setPhase('recorded');
  };

  const startRecording = async () => {
    setError(null);
    const perm = await requestRecordingPermissionsAsync().catch(() => null);
    if (!perm?.granted) {
      setError(t('stickers.sound_denied'));
      return;
    }
    try {
      await setAppAudioMode({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch {
      setError(t('stickers.sound_failed'));
      return;
    }
    startedAt.current = Date.now();
    setClip(null);
    setPhase('recording');
    // It stops by itself at the limit.
    timer.current = setTimeout(() => void stopRecording(), STICKER_AUDIO_MAX_MS);
  };

  const save = async () => {
    if (!clip) return;
    let bytes: number | undefined;
    try {
      bytes = (await readFileBytes(clip.uri)).length;
    } catch {
      bytes = undefined;
    }
    const verdict = checkRecording({ durationMs: clip.durationMs, bytes });
    if (verdict !== 'ok') {
      setError(t(verdict === 'too_big' ? 'stickers.sound_too_big' : verdict === 'too_long' ? 'stickers.sound_too_long' : 'stickers.sound_failed'));
      return;
    }
    setPhase('saving');
    try {
      const media = await uploadMedia({ uri: clip.uri, mimeType: 'audio/mp4', name: 'sticker-sound.m4a', durationMs: clip.durationMs });
      await setStickerAudio(sticker.id, media.id);
      await refreshStickerPacks();
      onClose();
    } catch {
      setPhase('recorded');
      setError(t('stickers.sound_failed'));
    }
  };

  const remove = async () => {
    setPhase('saving');
    try {
      await clearStickerAudio(sticker.id);
      await refreshStickerPacks();
      onClose();
    } catch {
      setPhase('idle');
      setError(t('stickers.sound_failed'));
    }
  };

  const hasSound = !!sticker.audio_media_id;
  const preview = () => {
    if (status.playing) {
      player.pause();
    } else {
      player.seekTo(0);
      player.play();
    }
  };

  const busy = phase === 'recording' || phase === 'saving';
  return (
    <SheetModal visible={asked != null} onRequestClose={busy ? stay : onClose}>
      <Pressable style={styles.backdrop} onPress={busy ? undefined : onClose}>
        <Pressable
          style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.md }]}
          onPress={(e) => e.stopPropagation()}
        >
          <SheetGlass color={colors.surface} />
          <CachedImage url={sticker.url} style={styles.sticker} contentFit="contain" />
          <Text style={[styles.title, { color: colors.text }]}>{t('stickers.sound_title')}</Text>
          <Text style={[styles.hint, { color: colors.textSecondary }]}>
            {t(hasSound && phase === 'idle' ? 'stickers.sound_has' : 'stickers.sound_hint', { seconds: STICKER_AUDIO_MAX_MS / 1000 })}
          </Text>
          {error ? <Text style={[styles.hint, { color: colors.danger }]}>{error}</Text> : null}

          <View style={styles.actions}>
            {phase === 'saving' ? (
              <ActivityIndicator color={colors.primary} />
            ) : phase === 'recording' ? (
              <Action icon="stop" label={t('stickers.sound_stop_recording')} onPress={() => void stopRecording()} color={colors.danger} onColor={colors.onPrimary} />
            ) : phase === 'recorded' ? (
              <>
                <Action icon={status.playing ? 'pause' : 'play'} label={t('stickers.sound_listen')} onPress={preview} color={colors.surfaceMuted} onColor={colors.text} />
                <Action icon="mic" label={t('stickers.sound_again')} onPress={() => void startRecording()} color={colors.surfaceMuted} onColor={colors.text} />
                <Action icon="checkmark" label={t('stickers.sound_save')} onPress={() => void save()} color={colors.primary} onColor={colors.onPrimary} />
              </>
            ) : (
              <>
                <Action icon="mic" label={t(hasSound ? 'stickers.sound_replace' : 'stickers.sound_record')} onPress={() => void startRecording()} color={colors.primary} onColor={colors.onPrimary} />
                {hasSound ? (
                  <Action icon="trash-outline" label={t('stickers.sound_remove')} onPress={() => void remove()} color={colors.surfaceMuted} onColor={colors.danger} />
                ) : null}
              </>
            )}
          </View>
        </Pressable>
      </Pressable>
    </SheetModal>
  );
}

function Action({
  icon,
  label,
  onPress,
  color,
  onColor,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  color: string;
  onColor: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.action, { backgroundColor: color }, pressed && { opacity: 0.85 }]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={18} color={onColor} />
      <Text style={[styles.actionLabel, { color: onColor }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: Radii.xxl,
    borderTopRightRadius: Radii.xxl,
    paddingTop: Spacing.lg,
    alignItems: 'center',
    overflow: 'hidden',
  },
  sticker: { width: 96, height: 96, marginBottom: Spacing.sm },
  title: { ...Typography.h3, paddingHorizontal: Spacing.xl },
  hint: { ...Typography.caption, textAlign: 'center', paddingHorizontal: Spacing.xl, paddingTop: Spacing.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Spacing.sm, padding: Spacing.xl },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: Radii.lg,
  },
  actionLabel: { ...Typography.callout, fontWeight: '600' },
});
