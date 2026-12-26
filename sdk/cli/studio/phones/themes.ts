import { tableColors, type TableColors } from '@/data/play-theme';
import { isLiquidLayout, type ThemeLayout, type ThemeTokens } from '@/data/theme-model';
import { packTokens, THEME_PACKS } from '@/data/theme-packs';
import { DEFAULT_LAYOUT } from '@/data/theme-model';

/** A theme of the app, on one of its two sides, as everything the Studio draws in the app's name needs it. */
export type Look = { colors: ThemeTokens; layout: ThemeLayout; table: TableColors; dark: boolean };

/** The themes that come with the app, in its own order. */
export const THEMES = THEME_PACKS.map((p) => ({ id: p.id, name: p.name }));
export type ThemeId = string;

const looks = new Map<string, Look>();
export function lookOf(theme: ThemeId, dark: boolean): Look {
  const key = `${theme}:${dark}`;
  const was = looks.get(key);
  if (was) return was;
  const pack = THEME_PACKS.find((p) => p.id === theme) ?? THEME_PACKS[0];
  const colors = packTokens(pack, dark ? 'dark' : 'light');
  const layout = { ...DEFAULT_LAYOUT, ...pack.layout };
  const look = { colors, layout, table: tableColors(colors, layout, dark), dark };
  looks.set(key, look);
  return look;
}
export const flows = (look: Look): boolean => isLiquidLayout(look.layout);
/** How much of its two colours is seen over the ground of a theme that flows, by night and by day (mobile/components/ui/liquid-backdrop.tsx). */
export const FLOWS = { dark: 0.62, light: 0.5 };
