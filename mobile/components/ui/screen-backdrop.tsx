import { StyleSheet, View } from 'react-native';

import { LiquidBackdrop } from '@/components/ui/liquid-backdrop';
import { isLiquidLayout, SCREEN_VEIL, withAlpha } from '@/data/theme-model';
import { useTheme } from '@/hooks/use-theme';

/**
 * The theme's ground for a pushed screen.
 *
 * Liquid was only drawn behind the tab shell, so every screen opened on top
 * of it (settings, profile, chat info, channels, bots…) fell back to a flat
 * background and the theme seemed to stop at the tabs. A pushed screen cannot
 * simply go transparent: the stack keeps the screen below rendered, and it
 * would show through. So each screen draws its own flow, opaque, as its first
 * child; it pauses itself while the screen is covered. Other themes draw
 * nothing here and keep the screen's own background. `dark` is for a call or a
 * live over a picture, which is dark whatever the app is set to. `veil` is how much of the
 * ground lies over the flow, for a screen whose text asks for more.
 */
export function ScreenBackdrop({ dark, veil = SCREEN_VEIL }: { dark?: boolean; veil?: number }) {
  const { colors, layout, isDark } = useTheme(dark ? 'dark' : undefined);
  if (!isLiquidLayout(layout)) return null;
  return (
    <>
      <LiquidBackdrop tint={colors.primary} accent={colors.info} base={colors.background} dark={isDark} />
      {/* These screens are mostly text, and the flow is a mid tone: even white
          only reached 4.2:1 on it, and hints were unreadable. A veil of the
          theme's ground keeps the colour moving but deeper (#393). */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(colors.background, veil) }]} />
    </>
  );
}
