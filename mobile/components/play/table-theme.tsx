import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { SheetGlass } from '@/components/ui/sheet-glass';
import { Radii, Shadows } from '@/constants/theme';
import type { GameId } from '@/data/api/play';
import { GAME_WASH, gameTint, tableColors, type TableColors } from '@/data/play-theme';
import { isLiquidLayout, withAlpha } from '@/data/theme-model';
import { useTheme } from '@/hooks/use-theme';

const Dark = createContext(false);

/** Around a game in a call or a live, which are dark whatever the theme is. */
export function DarkTable({ children }: { children: ReactNode }) {
  return <Dark.Provider value>{children}</Dark.Provider>;
}

/** What a call or a live stands on while there is a game in it. */
export function PlaceGround() {
  const { ground } = useTable(true);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: ground }]}>
      <ScreenBackdrop dark />
    </View>
  );
}

/** True inside `DarkTable`, for what takes `dark` as a prop. */
export const useDarkTable = () => useContext(Dark);

/** `dark` is for the call's or the live's own parts, outside `DarkTable`. */
export function useTable(dark?: boolean): TableColors {
  const inside = useContext(Dark);
  const { colors, layout, isDark } = useTheme(dark || inside ? 'dark' : undefined);
  return useMemo(() => tableColors(colors, layout, isDark), [colors, layout, isDark]);
}

/** Styles that take their colours from the table. `make` lives outside the component. */
export function useTableStyles<T>(make: (c: TableColors) => T): T {
  const c = useTable();
  return useMemo(() => make(c), [make, c]);
}

/**
 * What a game stands on: the theme's glass washed with the game's colour. The
 * pieces bring the rest. `over` says what is behind it: a screen's ground
 * (glass that lets it through), a sheet that is glass already, or a story,
 * where only something solid can be read.
 */
export function GameGlass({ game, over = 'screen' }: { game: GameId; over?: 'screen' | 'sheet' | 'story' }) {
  const c = useTable();
  const { colors } = useTheme(c.dark ? 'dark' : 'light');
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {over === 'story' ? <SheetGlass color={c.sheet} dark={c.dark} /> : null}
      <View style={[StyleSheet.absoluteFill, over === 'story' ? null : { backgroundColor: over === 'sheet' ? c.quiet : c.card }]} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(gameTint(game, colors), c.dark ? GAME_WASH.dark : GAME_WASH.light) }]} />
      <View style={[styles.rim, { backgroundColor: withAlpha(c.dark ? c.text : '#FFFFFF', c.dark ? 0.16 : 0.7) }]} />
    </View>
  );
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
  rim: { position: 'absolute', top: 0, left: 0, right: 0, height: 1 },
  floating: { borderRadius: Radii.xl, overflow: 'hidden' },
});
