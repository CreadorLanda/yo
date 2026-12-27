import { over, tune } from '@/data/color-math';
import { withAlpha, type ChatChrome, type ThemeTokens } from '@/data/theme-model';

/**
 * The colours of what is written and drawn inside a bubble, taken from the
 * bubble's own text colour. White at some opacity was written into every card,
 * which was wrong in any theme whose own bubbles are pale, and mixed black
 * icons with white words in the dark ones.
 */
export type BubbleInk = {
  text: string;
  /** Second lines and details. */
  soft: string;
  /** The time and the ticks. */
  meta: string;
  /** Names, actions and what is selected. */
  accent: string;
  /** On something filled with `accent`. */
  onAccent: string;
  /** A box set into the bubble: a quote, an option, a tile. */
  fill: string;
  /** The filled part of a bar in such a box. */
  fillStrong: string;
  line: string;
  link: string;
};

/** Its own colour, as far as it reads on the bubble. */
const linkOn = (link: string, text: string, bubble: string, under: string): string => (!link || link === text ? text : tune(link, [over(bubble, under)], 4.5));

export function bubbleInk(colors: ThemeTokens, chat: ChatChrome, mine: boolean): BubbleInk {
  if (mine) {
    const text = chat.textMine || colors.onPrimary;
    return {
      text,
      soft: withAlpha(text, 0.84),
      meta: chat.metaMine || withAlpha(text, 0.84),
      accent: text,
      // The bubble itself, without the glass.
      onAccent: withAlpha(chat.bubbleMine || colors.primary, 1),
      fill: withAlpha(text, 0.15),
      fillStrong: withAlpha(text, 0.3),
      line: withAlpha(text, 0.28),
      link: linkOn(chat.linkMine, text, chat.bubbleMine || colors.primary, chat.wallpaper || colors.surfaceMuted),
    };
  }
  const text = chat.textTheirs || colors.text;
  return {
    text,
    soft: colors.textSecondary,
    meta: chat.metaTheirs || colors.textMuted,
    accent: colors.primary,
    onAccent: colors.onPrimary,
    fill: withAlpha(colors.primary, 0.12),
    fillStrong: withAlpha(colors.primary, 0.3),
    line: withAlpha(text, 0.16),
    link: linkOn(chat.linkTheirs, text, chat.bubbleTheirs || colors.surface, chat.wallpaper || colors.surfaceMuted),
  };
}
