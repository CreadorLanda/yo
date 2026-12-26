import type { Piece } from '../piece.ts';
import { NATURE } from './nature.ts';

/** Every piece of the kit, by its name. */
export const PIECES: Readonly<Record<string, Piece>> = Object.fromEntries([...NATURE].map((p) => [p.id, p]));
