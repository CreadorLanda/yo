import type { Piece } from '../piece.ts';
import { HOUSES } from './houses.ts';
import { LAND } from './land.ts';
import { LIGHT } from './light.ts';
import { NATURE } from './nature.ts';
import { PLAY } from './play.ts';
import { RIDES } from './rides.ts';
import { STREET } from './street.ts';
import { THINGS } from './things.ts';
import { WATERS } from './water.ts';

/** Every piece of the kit, by its name. */
export const PIECES: Readonly<Record<string, Piece>> = Object.fromEntries([...NATURE, ...LAND, ...HOUSES, ...STREET, ...PLAY, ...THINGS, ...LIGHT, ...WATERS, ...RIDES].map((p) => [p.id, p]));
