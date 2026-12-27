import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { Text } from '@/components/ui/text';
import { Times } from '@/constants/motion';
import { CameraColors, Typography } from '@/constants/theme';
import { said } from '@/data/creations/model';
import type { Wear } from '@/data/lens/look';
import { lookOf } from '@/data/lens/wardrobe';
import { getLocale, t } from '@/i18n';

const SHOWN_MS = 1000;

/** The name of a filter over the picture, for a moment after it was chosen, and whose it is when it is not ours. */
export function LensName({ wear }: { wear: Wear }) {
  const [shown, setShown] = useState(false);
  const was = useRef(wear.id);
  useEffect(() => {
    // What was on when this opened was not chosen now.
    if (was.current === wear.id) return;
    was.current = wear.id;
    setShown(true);
    const timer = setTimeout(() => setShown(false), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [wear.id]);
  if (!shown) return null;
  const look = lookOf(wear.id);
  return (
    <View style={styles.room} pointerEvents="none">
      <Animated.View key={wear.id} entering={FadeIn.duration(Times.fade)} exiting={FadeOut.duration(Times.leave)} style={styles.words}>
        <Text style={styles.name} accessibilityLiveRegion="polite">
          {look ? said(look.name, getLocale()) : t('lens.none')}
        </Text>
        {look?.by ? <Text style={styles.by}>{t('lens.by', { by: look.by.name })}</Text> : null}
      </Animated.View>
    </View>
  );
}

const shade = { textShadowColor: 'rgba(0,0,0,0.45)', textShadowRadius: 10, textShadowOffset: { width: 0, height: 1 } } as const;

const styles = StyleSheet.create({
  room: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  words: { alignItems: 'center', gap: 2, paddingHorizontal: 32 },
  name: { ...Typography.h1, ...shade, color: CameraColors.onStage, textAlign: 'center' },
  by: { ...Typography.callout, ...shade, color: CameraColors.onStage, textAlign: 'center' },
});
