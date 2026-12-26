import type { Words } from '@/data/creations/model';
import { EDGES, GLOW, GRAIN, LEAK, POSTCARD, SKIN, TAPE } from '@/data/lens/shaders';

/**
 * Our own filters: recipes in the very format that creators write
 * (docs/tech/creators.md, section 9). The tables are made by
 * `scripts/lens-art.ts` and are in `assets/lens`. Pure: which file of the app
 * each picture is, only `house-art.ts` knows.
 */
export type House = {
  id: string;
  name: Words;
  recipe: { format: 'zwo.filter'; version: 1; steps: object[]; controls?: object[] };
  /** The text of its shaders, by the names the recipe gives them. */
  shaders: Readonly<Record<string, string>>;
};

const strength = (start = 1) => [{ id: 'strength', name: { pt: 'Força', en: 'Strength' }, min: 0, max: 1, start }];
const how = { amount: '$strength' };

/** Rec. 709: the eye reads green as far brighter than blue. */
const [LR, LG, LB] = [0.2126, 0.7152, 0.0722];
const S = 1.35;

/** The eight that the app had when a filter was twenty numbers. They look as they did. */
const MATRICES: readonly [id: string, name: Words, matrix: readonly number[]][] = [
  // Each colour pulled away from the grey it would be.
  ['vivid', { pt: 'Vivo', en: 'Vivid' }, [LR * (1 - S) + S, LG * (1 - S), LB * (1 - S), 0, 0, LR * (1 - S), LG * (1 - S) + S, LB * (1 - S), 0, 0, LR * (1 - S), LG * (1 - S), LB * (1 - S) + S, 0, 0, 0, 0, 0, 1, 0]],
  // Red up, blue down, and green held so that skin does not go orange.
  ['warm', { pt: 'Quente', en: 'Warm' }, [1.12, 0.02, 0, 0, 0.02, 0.01, 1.03, 0, 0, 0, 0, 0.01, 0.88, 0, 0, 0, 0, 0, 1, 0]],
  ['cool', { pt: 'Frio', en: 'Cool' }, [0.9, 0, 0.03, 0, 0, 0, 0.98, 0.03, 0, 0.01, 0.02, 0.02, 1.14, 0, 0.02, 0, 0, 0, 1, 0]],
  // Less range, and not less colour: black is lifted and everything is drawn towards the middle.
  ['fade', { pt: 'Desbotado', en: 'Fade' }, [0.82, 0.06, 0.04, 0, 0.1, 0.04, 0.82, 0.06, 0, 0.1, 0.05, 0.06, 0.82, 0, 0.11, 0, 0, 0, 1, 0]],
  // Cold shadows and warm lights.
  ['dusk', { pt: 'Anoitecer', en: 'Dusk' }, [1.06, 0.03, 0.06, 0, -0.02, 0.02, 0.96, 0.06, 0, -0.01, 0.04, 0.05, 1.1, 0, 0.03, 0, 0, 0, 1, 0]],
  ['mono', { pt: 'Mono', en: 'Mono' }, [LR, LG, LB, 0, 0, LR, LG, LB, 0, 0, LR, LG, LB, 0, 0, 0, 0, 0, 1, 0]],
  // The same grey pushed to both ends.
  ['noir', { pt: 'Noir', en: 'Noir' }, [LR * 1.35, LG * 1.35, LB * 1.35, 0, -0.14, LR * 1.35, LG * 1.35, LB * 1.35, 0, -0.14, LR * 1.35, LG * 1.35, LB * 1.35, 0, -0.14, 0, 0, 0, 1, 0]],
  // Grey first and then a tint, or it would only be yellowish.
  ['sepia', { pt: 'Sépia', en: 'Sepia' }, [LR * 1.07, LG * 1.07, LB * 1.07, 0, 0.02, LR * 0.94, LG * 0.94, LB * 0.94, 0, 0.01, LR * 0.72, LG * 0.72, LB * 0.72, 0, 0, 0, 0, 0, 1, 0]],
];

const lut = (name: string, much: string | number = '$strength') => ({ lut: `${name}.png`, with: { amount: much } });
const shader = (name: string, values: object) => ({ shader: `${name}.sksl`, with: values });
const grain = (much: string | number) => ({ ...shader('grain', { amount: much }), images: { grain: 'grain.png' } });

type Made = readonly [id: string, name: Words, steps: object[], shaders?: Record<string, string>, start?: number];

const MADE: readonly Made[] = [
  ['skin', { pt: 'Pele', en: 'Skin' }, [shader('skin', how), lut('clear', 0.45)], { 'skin.sksl': SKIN }, 0.65],
  ['clear', { pt: 'Claro', en: 'Clear' }, [lut('clear')]],
  ['late', { pt: 'Fim de tarde', en: 'Late sun' }, [lut('late')]],
  ['earth', { pt: 'Barro', en: 'Clay' }, [lut('earth')]],
  ['film', { pt: 'Película', en: 'Film' }, [lut('film'), grain(0.3)], { 'grain.sksl': GRAIN }],
  ['sea', { pt: 'Maresia', en: 'Sea air' }, [lut('sea')]],
  ['sweet', { pt: 'Algodão', en: 'Cotton' }, [shader('glow', { colour: [1, 0.93, 0.95], from: 0.35, wide: 0.05, amount: '$strength' }), lut('sweet')], { 'glow.sksl': GLOW }, 0.7],
  ['night', { pt: 'Noite', en: 'Night' }, [shader('glow', { colour: [1, 0.55, 0.32], from: 0.72, wide: 0.06, amount: '$strength' }), lut('night'), grain(0.22)], { 'glow.sksl': GLOW, 'grain.sksl': GRAIN }, 0.8],
  ['roll', { pt: 'Rolo antigo', en: 'Old roll' }, [lut('roll', 1), shader('leak', how), grain(0.5), shader('edges', { amount: 0.35 })], { 'leak.sksl': LEAK, 'grain.sksl': GRAIN, 'edges.sksl': EDGES }, 0.75],
  ['tape', { pt: 'Cassete', en: 'Tape' }, [shader('tape', how), lut('tape', 1)], { 'tape.sksl': TAPE }, 0.7],
  ['silver', { pt: 'Prata', en: 'Silver' }, [lut('silver', 1), grain('$strength'), shader('edges', { amount: 0.25 })], { 'grain.sksl': GRAIN, 'edges.sksl': EDGES }, 0.45],
  ['postcard', { pt: 'Postal', en: 'Postcard' }, [lut('film'), { shader: 'postcard.sksl', images: { grain: 'grain.png' } }], { 'postcard.sksl': POSTCARD }],
];

export const HOUSE: readonly House[] = [
  ...MADE.map(([id, name, steps, shaders = {}, start]): House => ({ id, name, recipe: { format: 'zwo.filter', version: 1, steps, controls: strength(start) }, shaders })),
  ...MATRICES.map(([id, name, matrix]): House => ({ id, name, recipe: { format: 'zwo.filter', version: 1, steps: [{ matrix, with: how }], controls: strength() }, shaders: {} })),
];
