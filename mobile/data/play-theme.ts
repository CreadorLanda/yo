import { PlayColors } from '@/constants/theme';
import type { GameId } from '@/data/api/play';
import { cardColor, isLiquidLayout, withAlpha, type ThemeLayout, type ThemeTokens } from '@/data/theme-model';

/**
 * The colours of a game table, taken from the theme in force (#260).
 *
 * Under Liquid a table is what the rest of the app is: glass over the flow.
 * The boards are glass too, two strengths of it, so the colour moves under the
 * pieces; and the back of a card is the flow's own ink. Under a flat theme
 * there is nothing behind the glass to show, so boards are printed in the
 * theme's primary on paper instead.
 */
export type TableColors = {
  dark: boolean;
  /** Under everything, where no flow is drawn. */
  ground: string;
  /** What a game's own card is made of: the theme's card. */
  card: string;
  /** A face, a chip, a result: what sits on the ground. Clear glass under Liquid. */
  pane: string;
  /** Hand to `SheetGlass`: what floats over the game. */
  sheet: string;
  text: string;
  /**
   * The second line. Under Liquid it is the text let through rather than the
   * theme's `textSecondary`: glass and tints sit under it here, and a fixed grey
   * fell to 2.8:1 on them.
   */
  soft: string;
  /** Something chosen or on: the text's colour as a ground, and what goes on it. */
  on: string;
  onInk: string;
  line: string;
  /** A quiet button, or a chip on a sheet. */
  quiet: string;
  main: string;
  mainInk: string;
  clockLow: string;
  /** Winning, in the colour of the trophy, as text or a mark on the ground. */
  win: string;

  /** Under the squares. */
  boardBase: string;
  squareLight: string;
  squareDark: string;
  coordOnLight: string;
  coordOnDark: string;
  /** Where a piece may go. */
  hint: string;
  rack: string;
  rackRim: string;
  /** An empty place in the rack where there is nothing behind it: the art. */
  rackHole: string;

  backInk: string;
  backFrom: string;
  backTo: string;
};

export function tableColors(colors: ThemeTokens, layout: ThemeLayout, dark: boolean): TableColors {
  const liquid = isLiquidLayout(layout);
  return {
    dark,
    ground: colors.background,
    card: cardColor(colors.surface, layout),
    pane: liquid ? withAlpha('#FFFFFF', dark ? 0.1 : 0.46) : colors.surface,
    sheet: colors.surface,
    text: colors.text,
    soft: liquid ? withAlpha(colors.text, dark ? 0.84 : 0.8) : colors.textSecondary,
    on: colors.text,
    onInk: colors.background,
    line: withAlpha(colors.text, dark ? 0.24 : 0.22),
    quiet: withAlpha(colors.text, dark ? 0.13 : 0.09),
    main: colors.primary,
    mainInk: colors.onPrimary,
    clockLow: dark ? PlayColors.clockLow : colors.danger,
    win: dark ? PlayColors.win : PlayColors.discYellowDeep,

    boardBase: liquid ? 'transparent' : PlayColors.paper,
    squareLight: liquid ? withAlpha(PlayColors.paper, dark ? 0.8 : 0.9) : withAlpha(colors.primary, 0.08),
    squareDark: liquid ? withAlpha(dark ? PlayColors.paper : colors.info, dark ? 0.32 : 0.46) : withAlpha(colors.primary, 0.56),
    coordOnLight: withAlpha(PlayColors.ink, 0.66),
    coordOnDark: liquid && dark ? withAlpha(PlayColors.paper, 0.86) : withAlpha(PlayColors.ink, 0.72),
    hint: withAlpha(PlayColors.ink, 0.36),
    rack: liquid ? withAlpha(colors.info, dark ? 0.5 : 0.72) : colors.primary,
    rackRim: withAlpha(PlayColors.paper, 0.4),
    rackHole: withAlpha(PlayColors.ink, 0.34),

    backInk: PlayColors.ink,
    backFrom: withAlpha(colors.primary, dark ? 0.74 : 0.9),
    backTo: withAlpha(colors.info, dark ? 0.74 : 0.9),
  };
}

/** The colour a game washes its glass with, to be told apart at a glance. */
export function gameTint(game: GameId, colors: Pick<ThemeTokens, 'info'>): string {
  switch (game) {
    case 'maka':
      return PlayColors.maka.r;
    case 'chess':
      return colors.info;
    case 'checkers':
      return PlayColors.maka.g;
    // Orange and not the counters' yellow, which goes olive on dark glass.
    case 'connect4':
      return '#E07A12';
  }
}

/** How much of it: any more, on dark glass, and the second line stops reading. */
export const GAME_WASH = { dark: 0.42, light: 0.3 } as const;

/** The game's colour where only a flat one can go: a message for old apps. */
export const GAME_FLAT: Record<GameId, string> = {
  maka: '#C9303A',
  chess: '#2B6FA8',
  checkers: '#1C7650',
  connect4: '#8A5A00',
};
