import { createContext } from 'react';

import type { ThemePack } from './theme-model';

/**
 * A theme that a part of the page wears in the place of the one in force: a
 * design in the gallery shows itself before anybody chose it. `useTheme` and
 * `Text` look here first, so whatever is drawn inside is dressed in it.
 */
export const WornTheme = createContext<ThemePack | null>(null);
