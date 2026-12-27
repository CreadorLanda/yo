import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';

import { LensPicker } from '@/components/lens/lens-picker';
import { Text } from '@/components/ui/text';
import { Times } from '@/constants/motion';
import { CameraColors, Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { appAlert } from '@/data/dialog-store';
import { useEngine } from '@/data/lens/engine';
import { useOnAir, wearOnAir } from '@/data/lens/on-air';
import { sampleUri } from '@/data/lens/samples';
import { t } from '@/i18n';

/** Opens and closes the filters of a call or of a live, and says so where the phone has none for them. */
export function useOnAirPanel(): { open: boolean; toggle: () => void; close: () => void } {
  const [open, setOpen] = useState(false);
  const engine = useEngine();
  return {
    open,
    toggle: () => {
      if (Platform.OS !== 'web' && engine === 'none') appAlert(t('lens.title'), t('lens.no_live'));
      else setOpen((was) => !was);
    },
    close: () => setOpen(false),
  };
}

/** The same row as everywhere, over the picture of oneself, which changes behind it as it does for the others. */
export function OnAirPanel({ onClose }: { onClose: () => void }) {
  const wear = useOnAir();
  const [still, setStill] = useState<string | null>(null);
  useEffect(() => {
    let on = true;
    void sampleUri('friends').then((uri) => on && setStill(uri));
    return () => {
      on = false;
    };
  }, []);
  return (
    <Animated.View entering={FadeInDown.duration(Times.leave)} exiting={FadeOutDown.duration(Times.fade)} style={styles.panel}>
      <View style={styles.head}>
        <Text style={styles.title}>{t('lens.title')}</Text>
        <Pressable onPress={onClose} hitSlop={6} style={styles.close} accessibilityRole="button" accessibilityLabel={t('common.close')}>
          <Ionicons name="close" size={20} color={CameraColors.onStage} />
        </Pressable>
      </View>
      {still ? <LensPicker ground="stage" doors={false} uri={still} wear={wear} onChange={wearOnAir} /> : <View style={styles.wait} />}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  panel: { marginHorizontal: Spacing.sm, marginBottom: Spacing.sm, paddingBottom: Spacing.sm, borderRadius: Radii.xl, backgroundColor: 'rgba(12,13,18,0.82)', overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', paddingLeft: Spacing.lg },
  title: { ...Typography.bodyStrong, color: CameraColors.onStage, flex: 1 },
  close: { width: Sizes.hitTarget, height: Sizes.hitTarget, alignItems: 'center', justifyContent: 'center' },
  wait: { height: 110 },
});
