import type { Kind } from '../../src/types.ts';
import { host } from '../host.ts';
import { filter } from './filter.tsx';
import { game } from './game.tsx';
import { mod } from './mod.tsx';
import type { Stage } from './stage.ts';
import { theme } from './theme.tsx';

const of = (kind: Kind): Stage => ({ game, mod, theme, filter })[kind];
/** The stage of what is being made in this folder. */
export const stage = (): Stage => of(host.get().project.kind);
