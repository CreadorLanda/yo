import { PlayColors } from '@/constants/theme';
import { over, tune } from '@/data/color-math';

/** The grounds to choose from, the theme's own first. White words read on all of them. */
export function rankColors(primary: string): string[] {
  const own = tune(over(primary, '#000000'), [PlayColors.paper], 4.5).toLowerCase();
  const { bowling, connect4, checkers, truths, chess } = PlayColors.flat;
  return [own, PlayColors.ink, bowling, connect4, checkers, truths, chess].filter((c, i, all) => all.indexOf(c) === i);
}
