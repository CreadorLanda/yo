import { LiquidBackdrop } from '@/components/ui/liquid-backdrop';
import { isLiquidLayout } from '@/data/theme-model';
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
 * nothing here and keep the screen's own background.
 */
export function ScreenBackdrop() {
  const { colors, layout, isDark } = useTheme();
  if (!isLiquidLayout(layout)) return null;
  return <LiquidBackdrop tint={colors.primary} accent={colors.info} base={colors.background} dark={isDark} />;
}
