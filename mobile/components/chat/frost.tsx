import { BlurView } from 'expo-blur';
import { Platform, StyleSheet, View } from 'react-native';

import { Radii } from '@/constants/theme';
import { withAlpha } from '@/data/theme-model';

// A browser's text area starts two lines tall, does not grow by itself and
// draws its own frame on focus. The phone does the right thing without help.
export const COMPOSER_ROWS = Platform.OS === 'web' ? { rows: 1 } : null;
export const COMPOSER_WEB = Platform.OS === 'web' ? ({ outlineStyle: 'none', fieldSizing: 'content' } as object) : null;

/** The translucent fill of the composer's floating shapes. */
export function Frost({ color, dark, radius = Radii.xl }: { color: string; dark: boolean; radius?: number }) {
  return (
    <View pointerEvents="none" style={[styles.frost, { borderRadius: radius }]}>
      <BlurView intensity={40} tint={dark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(color, 0.72) }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  frost: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
});
