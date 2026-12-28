import { anyLook, BEARDS, BOTTOMS, BUILDS, EARRINGS, FACES, GENDERS, GLASSES, HAIRS, HAIR_COLORS, MOVED, PAIRS, SHOES, SKINS, TOPS, WEARS, withChoice, writeLook, type PersonLook } from '../../../sdk/world/src/look.ts';
import type { Cut } from '../../../sdk/world/src/seen/portrait.ts';
import { CUTS } from '../../../sdk/world/src/seen/portrait.ts';
import type { Mood, Move } from '../../../sdk/world/src/seen.ts';

type Both = { pt: string; en: string };
/** One list to choose from: what it changes, what each choice is called, and what of the person is seen in its picture. */
export type List = {
  id: 'gender' | 'skin' | 'build' | 'beard' | 'glasses' | 'earrings' | 'hair' | 'hairColor' | 'face' | 'top' | 'bottom' | 'shoes' | 'wear' | 'colors';
  name: Both;
  names: readonly Both[];
  /** Numbers that are not to be chosen here any more. */
  gone?: { readonly [n: number]: unknown };
  cut: Cut;
  /** Choices that are seen from somewhere else: a tail is behind. */
  others?: { readonly [n: number]: Cut };
  /** Small and round, all in one line. */
  row?: true;
  /** Said in words, and not seen in a picture. */
  words?: true;
};
/** What is chosen in one place, and what the person does with something new there. `near`: what has to be seen of them, and all of their head is seen besides. */
export type Part = { id: string; name: Both; lists: readonly List[]; near: Cut; glad: readonly Move[]; mood: Mood; spins?: true };

const both = (pt: string, en: string): Both => ({ pt, en });
const tones = [both('muito escura', 'very dark'), both('escura', 'dark'), both('castanha-escura', 'dark brown'), both('castanha', 'brown'), both('castanha-clara', 'light brown'), both('morena clara', 'tan'), both('clara', 'light'), both('muito clara', 'very light')];
const HAIR_NAMES = [both('preto', 'black'), both('castanho muito escuro', 'very dark brown'), both('castanho', 'brown'), both('castanho avermelhado', 'reddish brown'), both('ruivo', 'red'), both('louro', 'blond'), both('grisalho', 'grey'), both('azul', 'blue')];
const PAIR_NAMES = [
  both('violeta e dourado', 'violet and gold'), both('coral e creme', 'coral and cream'), both('azul-mar e amarelo', 'sea blue and yellow'), both('verde e branco', 'green and white'),
  both('amarelo e azul-noite', 'yellow and night blue'), both('rosa e ameixa', 'pink and plum'), both('azul e laranja', 'blue and orange'), both('menta e roxo', 'mint and purple'),
  both('creme e barro', 'cream and clay'), both('vinho e pêssego', 'wine and peach'), both('laranja e azul-escuro', 'orange and dark blue'), both('vermelho e areia', 'red and sand'),
  both('azul-céu e branco', 'sky blue and white'), both('azeitona e amarelo', 'olive and yellow'), both('anil e verde-água', 'indigo and aqua'), both('lilás e roxo', 'lilac and purple'),
  both('branco e azul', 'white and blue'), both('orquídea e lima', 'orchid and lime'), both('petróleo e pele de pêssego', 'teal and pale peach'), both('tangerina e roxo', 'tangerine and purple'),
];

export const PARTS: readonly Part[] = [
  {
    id: 'body', name: both('Corpo', 'Body'), near: { high: 0.78, tall: 2.05 }, glad: ['wave', 'laugh'], mood: 'happy',
    lists: [
      { id: 'gender', name: both('Género', 'Gender'), names: GENDERS, gone: { 0: true }, cut: CUTS.face, words: true },
      { id: 'skin', name: both('Pele', 'Skin'), names: tones, cut: CUTS.face, row: true },
      { id: 'build', name: both('Corpo', 'Body'), names: BUILDS, cut: { high: 0.7, tall: 1.5, from: 16, up: 0.08 } },
    ],
  },
  {
    id: 'hair', name: both('Cabelo', 'Hair'), near: { high: 1.16, tall: 1.1 }, glad: ['laugh', 'cheer'], mood: 'happy', spins: true,
    lists: [
      { id: 'hairColor', name: both('Cor do cabelo', 'Hair colour'), names: HAIR_NAMES, cut: CUTS.face, row: true },
      { id: 'hair', name: both('Cabelo', 'Hair'), names: HAIRS, cut: CUTS.head, others: { 18: { ...CUTS.head, from: 145 } } },
    ],
  },
  { id: 'face', name: both('Cara', 'Face'), lists: [{ id: 'face', name: both('Cara', 'Face'), names: FACES, cut: CUTS.face }], near: { high: 1.2, tall: 0.95 }, glad: ['laugh'], mood: 'happy' },
  { id: 'beard', name: both('Barba', 'Beard'), lists: [{ id: 'beard', name: both('Barba', 'Beard'), names: BEARDS, cut: CUTS.face }], near: { high: 1.2, tall: 0.95 }, glad: ['laugh'], mood: 'happy' },
  { id: 'glasses', name: both('Óculos', 'Glasses'), lists: [{ id: 'glasses', name: both('Óculos', 'Glasses'), names: GLASSES, cut: CUTS.face }], near: { high: 1.2, tall: 0.95 }, glad: ['laugh', 'wave'], mood: 'wow' },
  { id: 'earrings', name: both('Brincos', 'Earrings'), lists: [{ id: 'earrings', name: both('Brincos', 'Earrings'), names: EARRINGS, cut: { ...CUTS.face, from: 40 } }], near: { high: 1.2, tall: 0.95 }, glad: ['laugh'], mood: 'happy', spins: true },
  { id: 'wear', name: both('Na cabeça', 'On the head'), lists: [{ id: 'wear', name: both('Na cabeça', 'On the head'), names: WEARS, gone: MOVED, cut: CUTS.head }], near: { high: 1.16, tall: 1.1 }, glad: ['wave', 'bow'], mood: 'wow' },
  { id: 'top', name: both('De cima', 'Top'), lists: [{ id: 'top', name: both('De cima', 'Top'), names: TOPS, cut: CUTS.top }], near: { high: 0.9, tall: 1.5 }, glad: ['clap', 'cheer'], mood: 'happy', spins: true },
  { id: 'bottom', name: both('De baixo', 'Bottom'), lists: [{ id: 'bottom', name: both('De baixo', 'Bottom'), names: BOTTOMS, cut: CUTS.bottom }], near: { high: 0.72, tall: 1.6 }, glad: ['dance'], mood: 'happy', spins: true },
  { id: 'shoes', name: both('Sapatos', 'Shoes'), lists: [{ id: 'shoes', name: both('Sapatos', 'Shoes'), names: SHOES, cut: CUTS.shoes }], near: { high: 0.62, tall: 1.55 }, glad: ['kick'], mood: 'happy' },
  { id: 'colors', name: both('Cores', 'Colours'), lists: [{ id: 'colors', name: both('Cores', 'Colours'), names: PAIR_NAMES, cut: { high: 0.86, tall: 1.42, from: 16, up: 0.05 } }], near: { high: 0.78, tall: 2.05 }, glad: ['cheer', 'clap'], mood: 'happy', spins: true },
];

/** Which one of a list they have now, and -1 when it is none of them. */
export const chosen = (look: PersonLook, list: List): number =>
  list.id === 'colors' ? PAIRS.findIndex(([a, b]) => a === look.main && b === look.other) : (look[list.id] ?? 0);
/** The numbers that can be chosen, in the order in which they are seen. */
export const numbersOf = (list: List): number[] => list.names.map((_, n) => n).filter((n) => !(list.gone && n in list.gone));
/** What a die gives: clothes and hair. Who they are stays, and that is what they said that they are, their skin, their body and their beard. */
export const thrown = (look: PersonLook): PersonLook =>
  withChoice(look, { glasses: 0, earrings: 0, ...anyLook(Math.random, look.gender), gender: look.gender ?? 0, skin: look.skin, build: look.build ?? 0, beard: look.beard ?? 0, number: look.number ?? 10 });
/**
 * Whoever says for the first time what they are, 1 to 3. Somebody who had made their character keeps all of it. Whoever had not
 * begins with another one, always the same: their own skin and colours, and hair and clothes out of what a die gives.
 */
export function said(look: PersonLook, gender: number, fresh: boolean): PersonLook {
  if (!fresh || gender === 3) return withChoice(look, { gender });
  let h = look.hair * 7919 + look.top * 104729 + look.bottom * 1299709 + (look.number ?? 0) * 15485863 + gender;
  const luck = () => {
    h = (Math.imul(h ^ (h >>> 15), 2246822519) + 0x6d2b79f5) | 0;
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
  };
  const { hair, top, bottom, wear, earrings = 0 } = anyLook(luck, gender);
  return withChoice(look, { gender, hair, top, bottom, wear, earrings });
}
/** The same person with that one. */
export function withOne(look: PersonLook, list: List, n: number): PersonLook {
  if (list.id === 'colors') return withChoice(look, { main: PAIRS[n][0], other: PAIRS[n][1] });
  // A dress lies over shorts and skirts: whoever chooses one of those takes the dress off.
  if (list.id === 'bottom' && UNDER.includes(n) && DRESSES.includes(look.top)) return withChoice(look, { bottom: n, top: 0 });
  return withChoice(look, { [list.id]: n });
}
const DRESSES = [7, 8];
const UNDER = [0, 1, 3, 4, 8];
/** What lies over the hair, and hides which one it is. */
const COVERS = [1, 2, 3, 4, 14, 17];
/** What lies over the face, or over the ears. */
const MASKS = [10, 12, 14];
/** As in the picture of a choice: them, with nothing over what is being chosen. */
export function forPicture(look: PersonLook, list: List, n: number): PersonLook {
  const it = withOne(look, list, n);
  // Nobody is drawn otherwise for it.
  delete it.gender;
  if ((list.id === 'hair' || list.id === 'hairColor') && COVERS.includes(it.wear)) it.wear = 0;
  if ((list.id === 'beard' || list.id === 'glasses' || list.id === 'face') && MASKS.includes(it.wear)) it.wear = 0;
  if (list.id === 'earrings' && [...COVERS, ...MASKS].includes(it.wear)) it.wear = 0;
  // Nobody sees the colour of hair on a head without any.
  if (list.id === 'hairColor' && (it.hair === 0 || it.hair === 13)) it.hair = 3;
  return it;
}
if (tones.length !== SKINS.length || HAIR_NAMES.length !== HAIR_COLORS.length || PAIR_NAMES.length !== PAIRS.length) throw new Error('A colour has no name.');

/** From where the picture of a choice is taken. */
export const cutOf = (list: List, n: number): Cut => list.others?.[n] ?? list.cut;
/** What a picture depends on: when it is the same, it is not drawn again. */
export const keyOf = (look: PersonLook, list: List, n: number): string => writeLook(forPicture(look, list, n));
