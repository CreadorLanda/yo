import type { Piece } from './piece.ts';

/**
 * How a piece is put down by somebody who does not say how high: on whatever is there (the ground, a table, a roof), on the
 * water when there is some, or in the air above it, where it is of any use.
 */
export type Stands = {
  on: 'floor' | 'water' | 'air';
  /** Metres between what is under it and its own place. */
  lift: number;
  /** It lies along a slope. What does not is upright on any ground. */
  leans?: boolean;
};

const FLOOR: Stands = { on: 'floor', lift: 0 };
const HOW: Record<string, Stands> = {
  // As high as one easily jumps up to.
  'pad.round': { on: 'air', lift: 0.9 },
  'pad.square': { on: 'air', lift: 0.9 },
  'pad.long': { on: 'air', lift: 0.9 },
  'pad.leaf': { on: 'air', lift: 0.9 },
  'pad.cloud': { on: 'air', lift: 0.4 },
  // Their top is where they are, and their roots hang down from there.
  'island.small': { on: 'air', lift: 4 },
  'island.wide': { on: 'air', lift: 6.4 },
  'island.long': { on: 'air', lift: 5 },
  // They turn around their middle, or around what they hang from.
  hammer: { on: 'air', lift: 4.8 },
  roller: { on: 'air', lift: 0.45 },
  swing: { on: 'air', lift: 4.6 },
  gust: { on: 'floor', lift: 0 },
  'wheel.big': { on: 'air', lift: 4 },
  ring: { on: 'air', lift: 1.9 },
  bunting: { on: 'air', lift: 3.4 },
  'string.lights': { on: 'air', lift: 3.6 },
  'lantern.paper': { on: 'air', lift: 3.4 },
  'lily.giant': { on: 'water', lift: -0.05 },
  'boat.dongo': { on: 'water', lift: -0.22 },
  'boat.small': { on: 'water', lift: -0.35 },
  'rock.round': { on: 'floor', lift: -0.05, leans: true },
  'rock.flat': { on: 'floor', lift: -0.03, leans: true },
  log: { on: 'floor', lift: 0, leans: true },
  belt: { on: 'floor', lift: 0, leans: true },
  'car.candongueiro': { on: 'floor', lift: 0, leans: true },
  'car.buggy': { on: 'floor', lift: 0, leans: true },
  'moto.kupapata': { on: 'floor', lift: 0, leans: true },
};
export const standsOf = (piece: Pick<Piece, 'id'>): Stands => HOW[piece.id] ?? FLOOR;
