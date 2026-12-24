import type Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ActivityIndicator, Keyboard, Linking, StyleSheet, View } from 'react-native';

import { ChoiceRow, Chip, ToolPanel } from '@/components/camera/story-dock';
import { Text } from '@/components/ui/text';
import { CameraColors, Spacing, Typography } from '@/constants/theme';
import { appAlert } from '@/data/dialog-store';
import { musicSources, pickMusic, type MusicSource } from '@/data/music-sources';
import type { MusicProblem, StoryMusicDraft } from '@/data/story-music';
import { t } from '@/i18n';

const ICONS: Record<MusicSource, keyof typeof Ionicons.glyphMap> = {
  library: 'musical-notes-outline',
  video: 'videocam-outline',
  files: 'folder-open-outline',
};

function explain(problem: MusicProblem) {
  if (problem === 'cancelled') return;
  if (problem === 'denied') {
    appAlert(t('stories.music'), t('stories.music_denied'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('location.open_settings'), onPress: () => void Linking.openSettings() },
    ]);
    return;
  }
  const why = {
    too_big: t('stories.music_too_big'),
    no_sound: t('stories.music_no_sound'),
    protected: t('stories.music_protected'),
    failed: t('stories.music_pick_failed'),
  };
  appAlert(t('stories.music'), why[problem]);
}

/** Where the song comes from, before there is one or to change it. */
export function StoryMusicSources({ onPicked, onDone }: { onPicked: (music: StoryMusicDraft) => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [working, setWorking] = useState(false);
  const choose = async (source: MusicSource) => {
    Keyboard.dismiss();
    setBusy(true);
    try {
      const picked = await pickMusic(source, () => setWorking(true));
      if (picked.ok) onPicked(picked.music);
      else explain(picked.reason);
    } finally {
      setBusy(false);
      setWorking(false);
    }
  };
  return (
    <ToolPanel title={t('stories.music')} onDone={onDone}>
      {working ? (
        <View style={styles.wait} accessibilityLiveRegion="polite">
          <ActivityIndicator size="small" color={CameraColors.onStage} />
          <Text style={styles.waitLabel}>{t('stories.music_working')}</Text>
        </View>
      ) : (
        <ChoiceRow>
          {musicSources().map((source) => (
            <Chip
              key={source}
              icon={ICONS[source]}
              label={t(`stories.music_source_${source}`)}
              disabled={busy}
              onPress={() => void choose(source)}
            />
          ))}
        </ChoiceRow>
      )}
    </ToolPanel>
  );
}

const styles = StyleSheet.create({
  wait: { height: 40, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.lg },
  waitLabel: { ...Typography.callout, color: CameraColors.onStage },
});
