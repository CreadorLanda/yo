import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { SheetGlass } from '@/components/ui/sheet-glass';
import { Radii, Shadows } from '@/constants/theme';
import { tableColors, type ClothId, type TableColors } from '@/data/play-theme';
import { isLiquidLayout, withAlpha, type ThemeLayout, type ThemeTokens } from '@/data/theme-model';
import { useTheme } from '@/hooks/use-theme';

const Dark = createContext(false);

/**
 * A table in a theme that is not the one in force: the gallery puts the twenty
 * side by side. `useTable()` looks here first.
 */
export const TablePreview = createContext<TableColors | null>(null);

/**
 * Worked out once per theme, not once per component: every card and every face
 * asks. Keyed by what goes into it, since two screens can hold two copies of
 * the same theme.
 */
const known = new Map<string, TableColors>();
function tableOf(colors: ThemeTokens, layout: ThemeLayout, dark: boolean): TableColors {
  const key = [
    dark, layout.wallpaperAnimation, layout.glassChrome, layout.glassIntensity, colors.primary, colors.onPrimary, colors.info,
    colors.background, colors.surface, colors.text, colors.textSecondary, colors.danger,
  ].join('|');
  const had = known.get(key);
  if (had) return had;
  // Someone moving a colour slider makes many; the last few are enough.
  if (known.size > 12) known.clear();
  const made = tableColors(colors, layout, dark);
  known.set(key, made);
  return made;
}

/** Around a game in a call, which is dark whatever the theme is. */
export function DarkTable({ children }: { children: ReactNode }) {
  return <Dark.Provider value>{children}</Dark.Provider>;
}

/** What a call stands on while there is a game in it. */
export function PlaceGround() {
  const { ground, veil } = useTable(true);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: ground }]}>
      <ScreenBackdrop dark veil={veil} />
    </View>
  );
}

/** True inside `DarkTable`, for what takes `dark` as a prop. */
export const useDarkTable = () => useContext(Dark);

/** `dark` is for the call's own parts, outside `DarkTable`. */
export function useTable(dark?: boolean): TableColors {
  const inside = useContext(Dark);
  const preview = useContext(TablePreview);
  const { colors, layout, isDark } = useTheme(dark || inside ? 'dark' : undefined);
  return preview ?? tableOf(colors, layout, isDark);
}

/** Styles that take their colours from the table. `make` lives outside the component. */
export function useTableStyles<T>(make: (c: TableColors) => T): T {
  const c = useTable();
  return useMemo(() => make(c), [make, c]);
}

/**
 * What a game stands on: its cloth. Under Liquid the cloth is thin where only
 * the screen's own ground is behind it, and whole over a sheet or a story.
 * Whatever is written on it takes the cloth's `ink` and `soft`.
 */
export function GameGlass({ game, over = 'screen' }: { game: ClothId; over?: 'screen' | 'sheet' | 'story' }) {
  const { ground, solid } = useTable().cloth[game];
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: over === 'screen' ? withAlpha(ground, solid) : ground }]} />;
}

/** What comes and goes over the game: a question, a request, the reactions. */
export function Floating({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const c = useTable();
  const { layout } = useTheme();
  return (
    <Animated.View
      entering={FadeInDown.duration(180)}
      // Android draws elevation through glass as a dark band.
      style={[Shadows.md, isLiquidLayout(layout) && { elevation: 0 }, styles.floating, style]}
    >
      <SheetGlass color={c.sheet} dark={c.dark} />
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  floating: { borderRadius: Radii.xl, overflow: 'hidden' },
});
