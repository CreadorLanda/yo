import type { Piece } from '../piece.ts';
import { HOUSES } from './houses.ts';
import { LAND } from './land.ts';
import { NATURE } from './nature.ts';
import { PLAY } from './play.ts';
import { THINGS } from './things.ts';

/** Every piece of the kit, by its name. */
export const PIECES: Readonly<Record<string, Piece>> = Object.fromEntries([...NATURE, ...LAND, ...HOUSES, ...PLAY, ...THINGS].map((p) => [p.id, p]));
