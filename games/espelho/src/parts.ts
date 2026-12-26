import { BOTTOMS, FACES, HAIRS, HAIR_COLORS, PAIRS, SHOES, SKINS, TOPS, WEARS, withChoice, type PersonLook } from '../../../sdk/world/src/look.ts';
import type { Cut } from '../../../sdk/world/src/seen/portrait.ts';
import { CUTS } from '../../../sdk/world/src/seen/portrait.ts';
import type { Mood, Move } from '../../../sdk/world/src/seen.ts';

type Both = { pt: string; en: string };
/** One list to choose from: what it changes, what each choice is called, and what of the person is seen in its picture. */
export type List = {
  id: 'skin' | 'hair' | 'hairColor' | 'face' | 'top' | 'bottom' | 'shoes' | 'wear' | 'colors';
  name: Both;
  names: readonly Both[];
  cut: Cut;
  /** Choices that are seen from somewhere else: a tail is behind. */
  others?: { readonly [n: number]: Cut };
  /** Small and round, all in one line. */
  row?: true;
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
  { id: 'skin', name: both('Pele', 'Skin'), lists: [{ id: 'skin', name: both('Pele', 'Skin'), names: tones, cut: CUTS.face }], near: { high: 1.12, tall: 1.05 }, glad: ['wave'], mood: 'happy' },
  {
    id: 'hair', name: both('Cabelo', 'Hair'), near: { high: 1.16, tall: 1.1 }, glad: ['laugh', 'cheer'], mood: 'happy', spins: true,
    lists: [
      { id: 'hairColor', name: both('Cor do cabelo', 'Hair colour'), names: HAIR_NAMES, cut: CUTS.face, row: true },
      { id: 'hair', name: both('Cabelo', 'Hair'), names: HAIRS, cut: CUTS.head, others: { 18: { ...CUTS.head, from: 145 } } },
    ],
  },
  { id: 'face', name: both('Cara', 'Face'), lists: [{ id: 'face', name: both('Cara', 'Face'), names: FACES, cut: CUTS.face }], near: { high: 1.2, tall: 0.95 }, glad: ['laugh'], mood: 'happy' },
  { id: 'wear', name: both('Na cabeça', 'On the head'), lists: [{ id: 'wear', name: both('Na cabeça', 'On the head'), names: WEARS, cut: CUTS.head }], near: { high: 1.16, tall: 1.1 }, glad: ['wave', 'bow'], mood: 'wow' },
  { id: 'top', name: both('De cima', 'Top'), lists: [{ id: 'top', name: both('De cima', 'Top'), names: TOPS, cut: CUTS.top }], near: { high: 0.9, tall: 1.5 }, glad: ['clap', 'cheer'], mood: 'happy', spins: true },
  { id: 'bottom', name: both('De baixo', 'Bottom'), lists: [{ id: 'bottom', name: both('De baixo', 'Bottom'), names: BOTTOMS, cut: CUTS.bottom }], near: { high: 0.72, tall: 1.6 }, glad: ['dance'], mood: 'happy', spins: true },
  { id: 'shoes', name: both('Sapatos', 'Shoes'), lists: [{ id: 'shoes', name: both('Sapatos', 'Shoes'), names: SHOES, cut: CUTS.shoes }], near: { high: 0.62, tall: 1.55 }, glad: ['kick'], mood: 'happy' },
  { id: 'colors', name: both('Cores', 'Colours'), lists: [{ id: 'colors', name: both('Cores', 'Colours'), names: PAIR_NAMES, cut: { high: 0.86, tall: 1.42, from: 16, up: 0.05 } }], near: { high: 0.78, tall: 2.05 }, glad: ['cheer', 'clap'], mood: 'happy', spins: true },
];

/** Which one of a list they have now, and -1 when it is none of them. */
export const chosen = (look: PersonLook, list: List): number =>
  list.id === 'colors' ? PAIRS.findIndex(([a, b]) => a === look.main && b === look.other) : look[list.id];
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
const COVERS = [1, 2, 3, 4, 14];
/** As in the picture of a choice: them, with nothing over what is being chosen. */
export function forPicture(look: PersonLook, list: List, n: number): PersonLook {
  const it = withOne(look, list, n);
  if ((list.id === 'hair' || list.id === 'hairColor') && COVERS.includes(it.wear)) it.wear = 0;
  // Nobody sees the colour of hair on a head without any.
  if (list.id === 'hairColor' && (it.hair === 0 || it.hair === 13)) it.hair = 3;
  return it;
}
if (tones.length !== SKINS.length || HAIR_NAMES.length !== HAIR_COLORS.length || PAIR_NAMES.length !== PAIRS.length) throw new Error('A colour has no name.');

/** From where the picture of a choice is taken. */
export const cutOf = (list: List, n: number): Cut => list.others?.[n] ?? list.cut;
/** What a picture depends on: when it is the same, it is not drawn again. */
export const keyOf = (look: PersonLook, list: List, n: number): string => JSON.stringify(Object.values(forPicture(look, list, n)));
