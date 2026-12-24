import { PlayColors } from '@/constants/theme';
import type { GameId } from '@/data/api/play';
import { contrast, mix, over, toRgba, tune, worst } from '@/data/color-math';
import { MAKA } from '@/data/play-model';
import { cardColor, isLiquidLayout, SCREEN_VEIL, withAlpha, type ThemeLayout, type ThemeTokens } from '@/data/theme-model';

/** Every game there is: those played at a table, and the two played in a chat's own messages. */
export type GameKind = GameId | 'bowling' | 'truths';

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
  /** How much of `ground` lies over the flow: more when the theme's text needs it. */
  veil: number;
  /** What a game's own card is made of: the theme's card. */
  card: string;
  /** A face, a chip, a result: what sits on the ground. Clear glass under Liquid. */
  pane: string;
  /** What opens over the game. Opaque, also under Liquid: it covers anything. */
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
  /** Around what the keyboard is on. */
  focus: string;
  /** Something wrong, as text on a sheet. */
  error: string;
  clockLow: string;
  /** A turn about to run out, on the edge of the page round a face. */
  turnLow: string;
  /** Winning, in the colour of the trophy, as text or a mark on the ground. */
  win: string;
  gold: string;
  goldInk: string;
  /** Under the list of the games. Opaque: it covers a chat or a call. */
  page: string;
  /** One game on it. Opaque, and always told from the page. */
  tile: string;
  /** The line of diamonds, on a sheet or on the page, and the turn round a face. */
  band: string;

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
  /** An empty place in the rack: the rack's own colour, darker than either button. */
  rackHole: string;

  /** The back of a card: its ornament, and the two ends of its ground. */
  backInk: string;
  backFrom: string;
  backTo: string;
};

/** What the flow looks like at its brightest and its darkest, under a veil. */
function flowUnder(colors: ThemeTokens, dark: boolean, veil: number): string[] {
  // The flow is painted without alpha (components/ui/liquid-backdrop.tsx), so
  // a colour that is let through counts whole here.
  const [a, b, base] = [colors.primary, colors.info, colors.background].map((c) => toRgba(c).slice(0, 3));
  const mid = a.map((v, i) => Math.min(255, (v + b[i]) / 2 + 46));
  const glow = 255 * (dark ? 0.12 : 0.22);
  const share = (dark ? 0.62 : 0.5) * (1 - veil);
  return [a, b, mid].flatMap((flow) =>
    [0, glow].map((light) => {
      const seen = flow.map((v, i) => base[i] + (Math.min(255, v + light) - base[i]) * share);
      return over(`rgb(${seen.join(',')})`, '#000000');
    }),
  );
}

const TWENTY = Array.from({ length: 21 }, (_, i) => i / 20);

/**
 * The colours of a table in a theme. The theme's own are kept wherever they
 * read; what does not is moved in lightness, by the least that does it. Themes
 * are made by hand too, so there is an answer for colours that cancel out.
 */
export function tableColors(colors: ThemeTokens, layout: ThemeLayout, dark: boolean): TableColors {
  const liquid = isLiquidLayout(layout);
  const ground = liquid ? over(withAlpha(colors.background, 1), '#000000') : over(colors.background, dark ? '#000000' : '#FFFFFF');
  const plain = (c: string) => over(c, ground);
  const primary = plain(colors.primary);
  const mainInk = over(colors.onPrimary, primary);
  const danger = plain(colors.danger);

  // Text first, since everything it lies on gives way to it.
  let veil = SCREEN_VEIL;
  let grounds = liquid ? flowUnder(colors, dark, veil) : [ground];
  let text = tune(plain(colors.text), grounds, 4.5);
  while (liquid && veil < 1 && worst(text, grounds) < 4.5) {
    veil = Math.min(1, Math.round((veil + 0.05) * 100) / 100);
    grounds = flowUnder(colors, dark, veil);
    text = tune(plain(colors.text), grounds, 4.5);
  }
  /** The first of twenty steps the text reads over; the last always does. */
  const giveWay = (step: (t: number) => string, under: readonly string[] = grounds) =>
    step(TWENTY.find((t) => worst(text, under.map((g) => over(step(t), g))) >= 4.5) ?? 1);
  // Something opaque gives way towards the ground the text reads best on.
  const harbour = grounds.reduce((best, g) => (contrast(text, g) > contrast(text, best) ? g : best));
  const towardsHarbour = (c: string) => giveWay((t) => over(withAlpha(harbour, t), c));

  const surface = plain(colors.surface);
  const pane = liquid
    ? giveWay((t) => withAlpha('#FFFFFF', (dark ? 0.1 : 0.46) * (1 - t)))
    : towardsHarbour(surface);
  const glass = cardColor(colors.surface, layout);
  const card = liquid ? giveWay((t) => withAlpha(colors.surface, toRgba(glass)[3] * (1 - t))) : towardsHarbour(surface);
  const sheet = towardsHarbour(liquid ? PlayColors.sheet[dark ? 'dark' : 'light'] : surface);
  const onPane = grounds.map((g) => over(pane, g));
  const page = liquid ? sheet : ground;
  // The theme's card. Where it is the colour of the page it moves towards the
  // text; where the text would no longer read, away from it.
  const from = liquid ? page : over(card, ground);
  const away = contrast(text, '#000000') > contrast(page, '#000000') ? '#000000' : '#FFFFFF';
  const told = (c: string) => contrast(c, page) >= 1.05 && contrast(text, c) >= 4.5;
  let tile = [text, away].flatMap((to) => TWENTY.map((t) => mix(from, to, t))).find(told);
  if (!tile) {
    // The text only just reads on a page that cannot get further from it: both give way.
    tile = TWENTY.map((t) => mix(page, away === '#000000' ? '#FFFFFF' : '#000000', t)).find((c) => contrast(c, page) >= 1.05)!;
    text = tune(text, [page, tile], 4.5);
  }
  const read = [...grounds, ...onPane, ...grounds.map((g) => over(card, g)), sheet, page, tile];

  // Under Liquid the second line is the text let through, not the theme's own:
  // a fixed grey fell to 2.8:1 on the glass.
  let soft = liquid ? '' : tune(plain(colors.textSecondary), read, 4.5);
  if (!soft || worst(soft, read) < 4.5) {
    soft = text;
    for (let a = liquid && dark ? 0.84 : 0.8; a < 1; a += 0.02) {
      const through = withAlpha(text, Math.round(a * 100) / 100);
      if (worst(through, read) < 4.5) continue;
      soft = through;
      break;
    }
  }

  return {
    dark,
    ground,
    veil,
    card,
    pane,
    sheet,
    text,
    soft,
    on: text,
    onInk: tune(ground, [text], 4.5),
    line: withAlpha(text, dark ? 0.24 : 0.22),
    quiet: giveWay((t) => withAlpha(text, (dark ? 0.13 : 0.09) * (1 - t)), [...grounds, sheet]),
    main: tune(primary, [mainInk], 4.5),
    mainInk,
    focus: tune(primary, grounds, 3),
    error: tune(danger, [sheet], 4.5),
    clockLow: tune(danger, [...grounds, ...onPane], 4.5),
    turnLow: tune(danger, [page], 3),
    win: tune(PlayColors.gold, grounds, 4.5),
    gold: PlayColors.gold,
    goldInk: PlayColors.goldInk,
    page,
    tile,
    band: tune(primary, [page, tile, sheet], 3),

    boardBase: liquid ? 'transparent' : PlayColors.paper,
    squareLight: liquid ? withAlpha(PlayColors.paper, dark ? 0.8 : 0.9) : withAlpha(colors.primary, 0.08),
    squareDark: liquid ? withAlpha(dark ? PlayColors.paper : colors.info, dark ? 0.32 : 0.46) : withAlpha(colors.primary, 0.56),
    coordOnLight: withAlpha(PlayColors.ink, 0.66),
    coordOnDark: liquid && dark ? withAlpha(PlayColors.paper, 0.86) : withAlpha(PlayColors.ink, 0.72),
    hint: withAlpha(PlayColors.ink, 0.36),
    rack: liquid ? withAlpha(colors.info, dark ? 0.5 : 0.72) : colors.primary,
    rackRim: withAlpha(PlayColors.paper, 0.4),
    rackHole: tune(mix(liquid ? plain(colors.info) : primary, PlayColors.violetInk, 0.55), [PlayColors.sewn.pearl.body, PlayColors.sewn.pink.body], 3),

    backInk: mix(primary, PlayColors.cardPaper, 0.55),
    backFrom: mix(tune(primary, [PlayColors.cardPaper], 9), PlayColors.goldInk, 0.45),
    backTo: tune(primary, [PlayColors.cardPaper], 3.2),
  };
}

/** The game's colour where only a flat one can go, under white: a message for old apps. */
export const GAME_FLAT: Record<GameKind, string> = (({ maka, ...others }) => ({ ...others, [MAKA]: maka }))(PlayColors.flat);
