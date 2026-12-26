import { createContext, useContext, useMemo, type ReactNode } from 'react';

import { bubbleInk } from '@/data/bubble-ink';
import { cardColor, DEFAULT_LAYOUT, isLiquidLayout, layoutMetrics, type ThemePack } from '@/data/theme-model';
import { packChat, packTokens, THEME_PACKS } from '@/data/theme-packs';
import type { Look } from '../line';

/** The theme of this phone, worked out as the app does (mobile/hooks/use-theme.ts), with no store behind it. */
const Now = createContext<Look>({ theme: '', dark: false, lang: 'en', letters: 1, calm: false });
export const Wear = ({ look, children }: { look: Look; children: ReactNode }) => <Now.Provider value={look}>{children}</Now.Provider>;
export const useLook = (): Look => useContext(Now);

export const packOf = (id: string): ThemePack => THEME_PACKS.find((p) => p.id === id) ?? THEME_PACKS[0];

export function themeOf({ theme, dark, letters }: Look) {
  const pack = packOf(theme);
  const scheme = dark ? ('dark' as const) : ('light' as const);
  const colors = packTokens(pack, scheme);
  const layout = { ...DEFAULT_LAYOUT, ...pack.layout };
  const chat = packChat(pack, scheme);
  return {
    scheme, colors, layout, chat, icons: {}, metrics: layoutMetrics(layout), isDark: dark, activeThemeId: pack.id, schemePreference: scheme,
    canvas: isLiquidLayout(layout) ? 'transparent' : colors.background,
    card: cardColor(colors.surface, layout),
    ink: { mine: bubbleInk(colors, chat, true), theirs: bubbleInk(colors, chat, false) },
    letters,
  };
}
export function useTheme() {
  const look = useLook();
  return useMemo(() => themeOf(look), [look]);
}
