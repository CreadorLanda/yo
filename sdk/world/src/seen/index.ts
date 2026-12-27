import type { Seen } from '../seen.ts';
import { makeAir as air } from './air.ts';
import { makeEffects as effects } from './effects.ts';
import { makeGround as ground } from './ground.ts';
import { makeLight as light, type WorldLight } from './light.ts';
import { makePeople as people } from './people.ts';
import { makeThings as things } from './things.ts';

/**
 * Everything that is seen of a world, behind the interfaces of `seen.ts`. The light comes first, and the others are
 * given the one that was made here.
 */
export const makeLight: Seen['makeLight'] = light;
export const makeThings: Seen['makeThings'] = (l) => things(l as WorldLight);
export const makePeople: Seen['makePeople'] = (l, most, cast) => people(l as WorldLight, most, null, cast);
export const makeGround: Seen['makeGround'] = (land, l) => ground(land, l as WorldLight);
export const makeAir: Seen['makeAir'] = (sky, l, beyond, water) => air(sky, l as WorldLight, beyond, water);
export const makeEffects: Seen['makeEffects'] = (l) => effects(l as WorldLight);
export { colorsOf } from './body.ts';
export { STILL } from './light.ts';
