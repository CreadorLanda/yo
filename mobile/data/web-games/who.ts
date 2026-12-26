import { isLook } from '@/data/character/look';

/** How somebody is shown to a game (docs/tech/creators.md, 5.3). Pure. */
export type Shown = { id: string; name: string; avatar?: string; look?: string };

/** What a phone says of its own person to the others at a table: a name, whether the game may see their picture, and their character. */
export type Card = { name: string; picture: boolean; look?: string };

/** What a game calls somebody who did not say who they are to it. */
export const NAMELESS = 'Player';
const NAME_MOST = 40;

/** What another phone says. Null when it says no name. */
export function readCard(text: string): Card | null {
  try {
    const raw = JSON.parse(text) as { name?: unknown; picture?: unknown; look?: unknown } | null;
    if (typeof raw?.name !== 'string') return null;
    const name = [...raw.name.replace(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, ' ').trim()].slice(0, NAME_MOST).join('');
    return name ? { name, picture: raw.picture === true, ...(isLook(raw.look) ? { look: raw.look } : {}) } : null;
  } catch {
    return null;
  }
}
