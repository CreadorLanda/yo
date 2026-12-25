import { BlurView } from 'expo-blur';
import { StyleSheet, View } from 'react-native';

import { useSheetEdge } from '@/components/ui/sheet-edge';
import { isLiquidLayout, sheetColor, withAlpha } from '@/data/theme-model';
import { useTheme } from '@/hooks/use-theme';

/**
 * The ground of a sheet, dialog or menu, drawn as its first child (#393).
 *
 * Under Liquid it is frosted glass: a blur of what is behind, tinted with
 * the surface colour solid enough to read over any content (`sheetColor`).
 * Android only blurs when asked to, so it is asked. Other themes get the
 * plain surface, exactly as before.
 *
 * The container drops its own background and clips (`overflow: 'hidden'`),
 * so the glass follows its corners. `dark` is for what opens inside a call or
 * a live, which are dark whatever the app is set to.
 */
export function SheetGlass({ color, dark }: { color: string; dark?: boolean }) {
  const { colors, layout, isDark } = useTheme(dark ? 'dark' : undefined);
  const liquid = isLiquidLayout(layout);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={useSheetEdge()}>
      {liquid ? (
        <BlurView
          intensity={Math.max(10, Math.min(100, layout.glassIntensity))}
          tint={isDark ? 'dark' : 'light'}
          experimentalBlurMethod="dimezisBlurView"
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: sheetColor(color, layout) }]} />
      {liquid ? (
        // The lit top rim of the tab bar's capsule, so a sheet reads as the
        // same glass and not as a dark block.
        <View style={[styles.rim, { backgroundColor: withAlpha(colors.text, 0.14) }]} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  rim: { position: 'absolute', top: 0, left: 0, right: 0, height: 1 },
});
