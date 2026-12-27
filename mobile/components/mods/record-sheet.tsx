import { RecordingPresets, requestRecordingPermissionsAsync, useAudioRecorder } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PlaySheet, TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { setAppAudioMode } from '@/data/audio-mode';
import { useHoldCapture } from '@/data/capture-hold';
import { useRecordingAsked, type RecordingAsked } from '@/data/mods/recording';
import { useLast } from '@/hooks/use-last';
import { t } from '@/i18n';

/**
 * A mod asked for a recording. This is the app's, so that whoever records sees when
 * it begins and when it ends, and the mod only gets what was handed over.
 */
export function ModRecorder() {
  const now = useRecordingAsked();
  const asked = useLast(now);
  if (!asked) return null;
  return (
    <PlaySheet visible={!!now} onClose={() => asked.done(null)} title={t('mods.record_title', { name: asked.name })}>
      <Recorder key={asked.name + asked.seconds} asked={asked} on={!!now} />
    </PlaySheet>
  );
}

function Recorder({ asked, on }: { asked: RecordingAsked; on: boolean }) {
  const c = useTable();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [recording, setRecording] = useState(false);
  const [gone, setGone] = useState(0);
  const [failed, setFailed] = useState(false);
  const from = useRef(0);
  useHoldCapture('microphone', recording);

  const stop = useCallback(
    async (keep: boolean) => {
      const seconds = Math.min(asked.seconds, (Date.now() - from.current) / 1000);
      setRecording(false);
      await recorder.stop().catch(() => {});
      await setAppAudioMode({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
      if (keep) asked.done(recorder.uri ? { uri: recorder.uri, seconds } : null);
    },
    [asked, recorder],
  );
  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => {
      const s = (Date.now() - from.current) / 1000;
      setGone(s);
      if (s >= asked.seconds) void stop(true);
    }, 200);
    return () => clearInterval(timer);
  }, [recording, asked.seconds, stop]);
  // Closed while it recorded: nothing goes on listening.
  useEffect(() => {
    if (!on && recording) void stop(false);
  }, [on, recording, stop]);

  const start = async () => {
    setFailed(false);
    const { granted } = await requestRecordingPermissionsAsync().catch(() => ({ granted: false }));
    if (!granted) return asked.done(null);
    try {
      await setAppAudioMode({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch {
      return setFailed(true);
    }
    from.current = Date.now();
    setGone(0);
    setRecording(true);
  };
  const share = Math.min(1, gone / asked.seconds);
  return (
    <View style={styles.body}>
      <Text style={[Typography.callout, { color: c.soft }]}>{failed ? t('mods.record_failed') : t('mods.record_body', { seconds: asked.seconds })}</Text>
      <View style={[styles.line, { backgroundColor: c.quiet }]} accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: asked.seconds, now: Math.round(gone) }}>
        <View style={[styles.done, { width: `${share * 100}%`, backgroundColor: c.main }]} />
      </View>
      {recording ? <TableButton label={t('mods.record_stop')} icon="stop" tone="main" onPress={() => void stop(true)} /> : <TableButton label={t('mods.record_start')} icon="mic" tone="main" onPress={() => void start()} />}
      <TableButton label={t('mods.no')} onPress={() => asked.done(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: Spacing.lg },
  line: { height: 6, borderRadius: Radii.pill, overflow: 'hidden' },
  done: { height: '100%', borderRadius: Radii.pill },
});
