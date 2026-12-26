import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { goBack } from '@/components/gallery/plain-screen';
import { Maker, Round } from '@/components/lens/maker';
import { TableButton } from '@/components/play/bits';
import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { appAlert, appPrompt } from '@/data/dialog-store';
import { UNTOUCHED, type Develop } from '@/data/lens/develop';
import { dropMade, FILTER_NAME_MOST, keepMade, useMadeHere, type MadeHere } from '@/data/lens/made-here';
import { t } from '@/i18n';

/**
 * A filter made with a finger.
 *
 *   /filter/new        a new one
 *   /filter/<id>       one that was made here, to change it
 */
export default function MakeFilterScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const was = useMadeHere().find((m) => m.id === id);
  const [kept, setKept] = useState<MadeHere | null>(null);
  // The one that it began as: once it is kept, the page goes on with it.
  const [first] = useState(was);

  const keep = (develop: Develop) => {
    if (first) return setKept(keepMade({ id: first.id, name: first.name, develop }));
    appPrompt(t('lens.name_title'), {
      message: t('lens.name_body'),
      placeholder: t('lens.name_place'),
      submitLabel: t('lens.keep'),
      onSubmit: (name) => {
        if (!name.trim()) return false;
        setKept(keepMade({ name: name.slice(0, FILTER_NAME_MOST), develop }));
        return true;
      },
    });
  };
  const leave = (changed: boolean) => {
    if (kept || !changed) return goBack();
    appAlert(t('lens.leave_title'), t('lens.leave_body'), [
      { text: t('lens.leave_stay'), style: 'cancel' },
      { text: t('lens.leave_go'), style: 'destructive', onPress: goBack },
    ]);
  };
  const remove = (it: MadeHere) =>
    appAlert(t('lens.drop_title', { name: it.name }), t('lens.drop_body'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('lens.drop'),
        style: 'destructive',
        onPress: () => {
          dropMade(it.id);
          goBack();
        },
      },
    ]);

  return (
    <Maker
      start={first?.develop ?? UNTOUCHED}
      onClose={leave}
      onKeep={keep}
      extra={first && !kept ? <Round icon="trash-outline" label={t('lens.drop')} onPress={() => remove(first)} /> : undefined}
      foot={
        kept ? (
          <Animated.View entering={FadeInDown.duration(220)} style={styles.done}>
            <View style={styles.words}>
              <Text style={styles.name} numberOfLines={1} accessibilityLiveRegion="polite">{t('lens.kept', { name: kept.name })}</Text>
              <Text style={styles.body}>{t('lens.kept_body')}</Text>
            </View>
            <TableButton tone="main" label={t('lens.try')} onPress={() => router.replace({ pathname: '/camera', params: { filter: kept.id } } as Href)} />
            <Pressable onPress={() => router.replace({ pathname: '/filter/publish', params: { id: kept.id } } as Href)} style={({ pressed }) => [styles.other, pressed && styles.pressed]} accessibilityRole="button">
              <Text style={styles.otherText}>{t(kept.sent ? 'lens.publish_again' : 'lens.publish')}</Text>
            </Pressable>
          </Animated.View>
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  done: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm, gap: Spacing.md },
  words: { gap: 2 },
  other: { minHeight: Sizes.control, borderRadius: Radii.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: CameraColors.hairline },
  otherText: { ...Typography.bodyStrong, color: CameraColors.onStage },
  pressed: { opacity: 0.75 },
  name: { ...Typography.h2, color: CameraColors.onStage },
  body: { ...Typography.callout, color: CameraColors.onStageMuted },
});
