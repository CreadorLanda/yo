/**
 * What the Studio uses of mobile/data/play-theme.ts. The module itself is what is
 * bundled; its types lead, through the server's answers, to half of the app,
 * which cannot be read without everything that the app has installed.
 * test/unit/app.test.ts holds the real one to this.
 */
import type { ThemeLayout, ThemeTokens } from '@/data/theme-model';

export type TableColors = Record<
  'ground' | 'card' | 'pane' | 'sheet' | 'text' | 'soft' | 'line' | 'quiet' | 'main' | 'mainInk' | 'focus' | 'error' | 'page' | 'tile' | 'band' | 'gold' | 'goldInk',
  string
>;
export function tableColors(colors: ThemeTokens, layout: ThemeLayout, dark: boolean): TableColors;
