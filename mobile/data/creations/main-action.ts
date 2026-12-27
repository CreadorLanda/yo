import type { Kind } from '@/data/creations/model';
import type { Stop } from '@/data/creations/running';

/**
 * The one main button of a creation: it says what will happen when it is
 * touched, and nothing else on the page has to. Pure.
 *
 * `play` and `install` ask first when it is the first time. `using` and
 * `there` are not buttons: they say how things are.
 */
export type Main = 'play' | 'install' | 'use' | 'using' | 'open' | 'there' | 'update' | 'stopped';

export function mainOf({ kind, house, here, stop, waits, inForce, opens }: {
  kind: Kind;
  house: boolean;
  /** It is installed. */
  here: boolean;
  stop: Stop | null;
  /** A version that wants more waits for a yes. */
  waits: boolean;
  /** A theme that is on. */
  inForce: boolean;
  /** A mod with a screen of its own to go to. */
  opens: boolean;
}): Main {
  if (house) return 'play';
  if (here && stop) return 'stopped';
  if (waits) return 'update';
  if (kind === 'game') return 'play';
  if (kind === 'theme') return here && inForce ? 'using' : 'use';
  if (!here) return 'install';
  if (kind === 'filter') return 'use';
  return opens ? 'open' : 'there';
}
