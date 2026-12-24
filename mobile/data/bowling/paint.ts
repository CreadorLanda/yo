import { BowlingColors, PlayColors } from '@/constants/theme';
import { contrast, mix, over, toRgba, tune } from '@/data/color-math';
import type { TableColors } from '@/data/play-theme';

/**
 * What the lane, the ball and the pins are painted with: the colours of the
 * theme in force, the same that the other games' tables take. Only a cloth the
 * person chose for their ball brings colours of its own, on the ball.
 */

/** What a ball can wear: the theme's own colour, or a cloth of the continent. In the order the shader knows them. */
export const CLOTHS = ['theme', 'samakaka', 'kente', 'bogolan'] as const;
export type BowlingCloth = (typeof CLOTHS)[number];
export const isCloth = (id: unknown): id is BowlingCloth => CLOTHS.includes(id as BowlingCloth);

/** A ball in flat colours: its resin, the ground of its band, and the band's figures. */
export type BallColors = readonly [skin: string, band: string, one: string, two: string];

export function ballColors(c: TableColors, cloth: BowlingCloth): BallColors {
  if (cloth === 'theme') return [c.main, PlayColors.cardPaper, c.backFrom, c.backFrom];
  return BowlingColors.balls[cloth];
}

/** The colours of the scene, still as text: `paintOf` turns them into light. */
export function sceneColors(c: TableColors) {
  const card = over(c.card, c.ground);
  // A theme whose cards are the colour of its ground still has a lane to see.
  const text = over(c.text, c.ground);
  let lane = card;
  for (let t = 0.09; contrast(lane, c.ground) < 1.12 && t < 0.4; t += 0.03) lane = mix(card, text, t);
  return {
    room: c.ground,
    lane,
    mark: over(c.soft, lane),
    // The line of light, and the beads that show where the ball goes: read on the lane.
    line: tune(c.main, [lane], 2.4),
    // The panel is the back of our cards: white always stands out on it.
    deep: c.backFrom,
    high: c.backTo,
  };
}

const light = (color: string): number[] => toRgba(color).slice(0, 3).map((v) => (v / 255) ** 2.2);

export type Paint = ReturnType<typeof paintOf>;

/** The colours as the shader takes them: light, not screen values. */
export function paintOf(c: TableColors, cloth: BowlingCloth) {
  const { room, lane, mark, line, deep, high } = sceneColors(c);
  const [skin, band, one, two] = ballColors(c, cloth).map(light);
  return {
    u_room: light(room),
    u_lane: light(lane),
    u_mark: light(mark),
    u_line: light(line),
    u_deep: light(deep),
    u_high: light(high),
    u_skin: skin,
    u_band: band,
    u_one: one,
    u_two: two,
    u_cloth: CLOTHS.indexOf(cloth),
  };
}
