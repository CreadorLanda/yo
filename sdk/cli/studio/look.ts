import { CallColors, Colors, Palette, PlayColors, Radii } from '@/constants/theme';
import { tune } from '@/data/color-math';
import { withAlpha } from '@/data/theme-model';

/**
 * What the Studio itself is painted with: the tokens of the app
 * (mobile/constants/theme.ts), said to the style sheet once for each side. The
 * phones on it wear their own themes and take nothing from here.
 */
export function studioColours(dark: boolean): Record<string, string> {
  const c = dark ? Colors.dark : Colors.light;
  const ground = dark ? c.background : Palette.neutral[100];
  const panel = c.surface;
  const under = [ground, panel, c.surfaceElevated];
  return {
    ground,
    panel,
    raised: c.surfaceElevated,
    well: dark ? Colors.dark.surfaceMuted : Palette.neutral[50],
    line: c.border,
    hair: c.divider,
    text: c.text,
    soft: tune(c.textSecondary, under, 4.5),
    // Only for what is off, or says nothing by itself.
    faint: c.textMuted,
    main: c.primary,
    'on-main': c.onPrimary,
    // Words in the colour of the house, on any of the grounds.
    'main-ink': tune(c.primary, under, 4.5),
    tint: withAlpha(c.primary, dark ? 0.2 : 0.12),
    hover: withAlpha(c.text, dark ? 0.07 : 0.05),
    press: withAlpha(c.text, dark ? 0.12 : 0.09),
    danger: tune(dark ? c.danger : Palette.semantic.dangerFill, under, 4.5),
    'danger-tint': withAlpha(c.danger, dark ? 0.16 : 0.09),
    warning: tune(c.warning, under, 4.5),
    'warning-tint': withAlpha(c.warning, dark ? 0.14 : 0.12),
    good: tune(c.success, under, 4.5),
    gold: PlayColors.gold,
    // Under the gold, where the ground is too light for gold to be seen by itself.
    'gold-under': withAlpha(PlayColors.goldInk, dark ? 0 : 0.34),
    'gold-ink': PlayColors.goldInk,
    body: dark ? Palette.neutral[700] : Palette.neutral[900],
    shade: dark ? CallColors.scrim : withAlpha(Palette.neutral[900], 0.28),
  };
}

export function wear(dark: boolean): void {
  const { style, dataset } = document.documentElement;
  for (const [name, value] of Object.entries(studioColours(dark))) style.setProperty(`--${name}`, value);
  for (const [name, value] of Object.entries(Radii)) style.setProperty(`--r-${name}`, `${value}px`);
  style.colorScheme = dark ? 'dark' : 'light';
  dataset.dark = String(dark);
}

export const prefersDark = (): MediaQueryList => matchMedia('(prefers-color-scheme: dark)');
export const isCalm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
