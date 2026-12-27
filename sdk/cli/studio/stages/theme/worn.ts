import { over, toRgba, tune, worst } from '@/data/color-math';
import { parseThemeCss } from '@/data/theme-css';
import {
  DEFAULT_LAYOUT,
  isLiquidLayout,
  layoutMetrics,
  withAlpha,
  type ChatChrome,
  type ThemeLayout,
  type ThemeMode,
  type ThemePack,
  type ThemeTokens,
} from '@/data/theme-model';
import { packChat, packTokens } from '@/data/theme-packs';
import { FLOWS } from '../../phones/themes.ts';

export type Worn = {
  colors: ThemeTokens;
  chat: ChatChrome;
  layout: ThemeLayout;
  metrics: ReturnType<typeof layoutMetrics>;
  icons: Partial<Record<string, string>>;
  dark: boolean;
  liquid: boolean;
};
/** One side of it, worked out as the app does (mobile/data/theme-store.ts), its style sheet over the rest. */
export function wornBy(pack: ThemePack, dark: boolean): Worn {
  const scheme: ThemeMode = dark ? 'dark' : 'light';
  const css = pack.customCss ? parseThemeCss(pack.customCss) : null;
  const all: ThemePack = css
    ? {
        ...pack,
        tokens: { [scheme]: { ...pack.tokens[scheme], ...css.tokens } },
        chat: { [scheme]: { ...pack.chat?.[scheme], ...css.chat } },
        layout: { ...pack.layout, ...css.layout },
      }
    : pack;
  const layout = { ...DEFAULT_LAYOUT, ...all.layout };
  return {
    colors: packTokens(all, scheme),
    chat: packChat(all, scheme),
    layout,
    metrics: layoutMetrics(layout),
    icons: pack.icons ?? {},
    dark,
    liquid: isLiquidLayout(layout),
  };
}

// ---- whether it can be read

export type Part = 'tokens' | 'chat';
/** Words are read without effort from here on. */
const READS = 4.5;
/** The time of a message is only glanced at. */
const GLANCED = 3;
/** Where the app flows, words lie on a middle tone, and even white reaches little more than four. */
const onFlow = ({ colors, dark, liquid }: Worn): string[] =>
  liquid ? [colors.primary, colors.info].map((c) => over(withAlpha(c, FLOWS[dark ? 'dark' : 'light']), colors.background)) : [];
/** What is written, and on what, wherever the app does it. */
const PAIRS: readonly { part: Part; ink: string; on: (w: Worn) => string[]; least?: number }[] = [
  { part: 'tokens', ink: 'text', on: ({ colors }) => [colors.background, colors.surface] },
  { part: 'tokens', ink: 'textSecondary', on: ({ colors }) => [colors.background, colors.surface] },
  { part: 'tokens', ink: 'textMuted', on: ({ colors }) => [colors.background, colors.surface], least: GLANCED },
  { part: 'tokens', ink: 'onPrimary', on: ({ colors }) => [colors.primary] },
  { part: 'tokens', ink: 'danger', on: ({ colors }) => [colors.background, colors.surface], least: GLANCED },
  { part: 'tokens', ink: 'text', on: onFlow, least: GLANCED },
  { part: 'tokens', ink: 'textSecondary', on: onFlow, least: GLANCED },
  { part: 'chat', ink: 'textMine', on: ({ chat }) => [chat.bubbleMine] },
  { part: 'chat', ink: 'metaMine', on: ({ chat }) => [chat.bubbleMine], least: GLANCED },
  { part: 'chat', ink: 'textTheirs', on: ({ chat }) => [chat.bubbleTheirs] },
  { part: 'chat', ink: 'metaTheirs', on: ({ chat }) => [chat.bubbleTheirs], least: GLANCED },
  {
    part: 'chat',
    ink: 'datePillText',
    on: ({ chat, layout }) => (layout.datePillStyle === 'pill' ? [chat.datePillBg] : layout.datePillStyle === 'text' ? [chat.wallpaper] : []),
  },
  { part: 'chat', ink: 'systemText', on: ({ chat, layout }) => [layout.systemMsgStyle === 'plain' ? chat.wallpaper : chat.systemBg] },
];

export type Hard = { part: Part; ink: string; color: string; on: string; ratio: number; better: string };
/** The colours that can hardly be read where they are used, and for each the nearest one that can. */
export function hardToRead(w: Worn): Hard[] {
  const wall = over(w.chat.wallpaper || w.colors.background, w.colors.background);
  const seen = new Set<string>();
  return PAIRS.flatMap(({ part, ink, on, least = READS }): Hard[] => {
    const color = (w[part === 'tokens' ? 'colors' : 'chat'] as Record<string, string>)[ink];
    // What lets something through is read on what is behind it too.
    const under = on(w).map((c) => over(c || w.colors.surface, wall));
    if (!color || !under.length || seen.has(ink)) return [];
    const ratio = worst(color, under);
    if (ratio >= least) return [];
    seen.add(ink);
    const hardest = under.reduce((a, b) => (worst(color, [a]) <= worst(color, [b]) ? a : b));
    return [{ part, ink, color, on: hardest, ratio, better: hexOf(tune(over(color, hardest), under, least)) }];
  });
}

const two = (n: number) => Math.round(n).toString(16).padStart(2, '0').toUpperCase();
/** As it is written in the file: `#5B3DF5`, with two more letters when something is seen through it. */
export function hexOf(color: string): string {
  const [r, g, b, a] = toRgba(color);
  return `#${two(r)}${two(g)}${two(b)}${a < 1 ? two(a * 255) : ''}`;
}
/** The same colour, let through as much as the one that it takes the place of. */
export function withThrough(hex: string, was: string): string {
  const a = toRgba(was)[3];
  return `${hexOf(hex)}${a < 1 ? two(a * 255) : ''}`;
}
