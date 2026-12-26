import type { PersonLook } from '../../../sdk/world/src/look.ts';
import { makeBody } from '../../../sdk/world/src/seen/body.ts';

/** How high each hair with each thing on it comes, measured once: it is a body made for nothing else. */
const known = new Map<string, number>();
/** How tall somebody is with their hair and what is on it, in metres. */
export function tallOf(look: PersonLook): number {
  const key = `${look.hair} ${look.wear}`;
  let tall = known.get(key);
  if (tall === undefined) {
    const g = makeBody(look, 0);
    g.computeBoundingBox();
    known.set(key, (tall = g.boundingBox!.max.y));
    g.dispose();
  }
  return tall;
}
