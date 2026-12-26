import { useContext, useMemo } from 'react';
import { useColorScheme as useSystemScheme } from 'react-native';

import type { ThemeIcons } from '@/data/theme-icons';
import { cardColor, isLiquidLayout } from '@/data/theme-model';
import {
  getResolvedChat,
  getResolvedColors,
  getResolvedIcons,
  getResolvedLayout,
  layoutMetrics,
  useActiveThemeId,
  useSchemePreference,
  useThemeStoreRev,
  type ChatChrome,
  type ThemeLayout,
  type ThemeTokens,
} from '@/data/theme-store';
import { WornTheme } from '@/data/worn-theme';

/**
 * App theme hook.
 * Merges marketplace packs + personal GB-style overrides.
 *
 * `only` asks for one side of the theme whatever the app is set to: a call or
 * a live is dark in both, and what opens inside it has to match.
 *
 * Inside a `WornTheme` it is that theme that answers, and not the one in force.
 */
export function useTheme(only?: 'light' | 'dark') {
  const system = useSystemScheme() ?? 'light';
  const pref = useSchemePreference();
  const activeId = useActiveThemeId();
  const rev = useThemeStoreRev();
  const worn = useContext(WornTheme) ?? undefined;

  const scheme = only ? only : pref === 'system' ? (system === 'dark' ? 'dark' : 'light') : pref;

  const colors = useMemo(
    () => getResolvedColors(scheme, worn) as ThemeTokens,
    // rev invalidates every pack / chrome / personal change
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scheme, activeId, pref, rev, worn],
  );

  const layout = useMemo(
    () => getResolvedLayout(worn) as ThemeLayout,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeId, rev, worn],
  );

  const chat = useMemo(
    () => getResolvedChat(scheme, worn) as ChatChrome,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scheme, activeId, pref, rev, worn],
  );

  const icons = useMemo(
    () => getResolvedIcons(worn) as ThemeIcons,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeId, rev, worn],
  );

  const metrics = useMemo(() => layoutMetrics(layout), [layout]);

  // What a top-level screen paints its ground with. Normally the background;
  // under liquid, nothing, so the flow drawn behind the tab shell shows.
  // Only screens that live inside that shell should use it: a pushed screen
  // that went transparent would show the one under it.
  const canvas = isLiquidLayout(layout) ? 'transparent' : colors.background;
  // A card on a screen: glass under liquid, the surface otherwise. Never for
  // sheets, menus or dialogs, which must stay opaque over what is beneath.
  const card = cardColor(colors.surface, layout);

  return {
    scheme,
    colors,
    chat,
    layout,
    icons,
    metrics,
    canvas,
    card,
    isDark: scheme === 'dark',
    activeThemeId: worn?.id ?? activeId,
    schemePreference: pref,
  };
}
