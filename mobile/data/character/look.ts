// The same as sdk/world/src/look.ts, which is where it is written: __tests__/character.test.ts holds the two together.
type Both = { pt: string; en: string };

/**
 * What a person looks like, as a short text that travels with them: `1.s2h3k1f0t2b1o0w0.5B3DF5.FFB90F`.
 * One letter for each choice and a number of its list, and then their two colours. What an
 * app does not know yet is drawn as it would be without it, so a new hat breaks no old game,
 * and is written back as it came, so an old app takes nothing away from a newer one.
 */
export type PersonLook = {
  /** 0 to 7, from the darkest to the palest. */
  skin: number;
  hair: number;
  hairColor: number;
  face: number;
  top: number;
  bottom: number;
  shoes: number;
  /** Something on the head: 0 is nothing. */
  wear: number;
  /** These came later, and whoever has none of them says nothing of them: 0 is none, and for the build the first one. */
  glasses?: number;
  beard?: number;
  earrings?: number;
  build?: number;
  /** What they said that they are: 1 a man, 2 a woman, and 3 that they would rather not say. Nothing while nobody asked. */
  gender?: number;
  /** On the back of a football shirt, 0 to 99. */
  number?: number;
  /** `#RRGGBB` of the top, and of the rest. */
  main: string;
  other: string;
  /**
   * What a newer app wrote and this one does not know, by its letter: the number, and what is there in its place when the
   * letter is known and only the number is not. Whoever chooses something else for that letter says so with `withChoice`.
   */
  newer?: { readonly [letter: string]: { is: number; as?: number } };
};

const name = (pt: string, en: string): Both => ({ pt, en });
/** The lists, in the order of their numbers. New ones go at the end, because what people chose is written with these numbers. */
export const SKINS = ['#57382D', '#6F4736', '#88573E', '#A16A49', '#B77F58', '#CD9A72', '#DEB591', '#EDCEB3'] as const;
export const HAIR_COLORS = ['#1D1713', '#36241B', '#543422', '#7C452B', '#B15D2D', '#CF9E4C', '#BEC5CC', '#4963B3'] as const;
export const HAIRS: readonly Both[] = [
  name('Careca', 'Bald'),
  name('Rente', 'Close crop'),
  name('Degradê alto', 'High fade'),
  name('Afro', 'Afro'),
  name('Afro grande', 'Big afro'),
  name('Dois puxos', 'Two puffs'),
  name('Puxo alto', 'High puff'),
  name('Tranças soltas', 'Box braids'),
  name('Tranças nagô', 'Cornrows'),
  name('Tranças curtas com missangas', 'Short braids with beads'),
  name('Nós bantu', 'Bantu knots'),
  name('Twists', 'Twists'),
  name('Rastas', 'Locs'),
  name('Lenço', 'Head wrap'),
  name('Liso comprido', 'Long and straight'),
  name('Liso curto com franja', 'Bob with a fringe'),
  name('Encaracolado', 'Curls'),
  name('Risco ao lado', 'Side parting'),
  name('Rabo de cavalo', 'Ponytail'),
  name('Crista afro', 'Frohawk'),
];
export const FACES: readonly Both[] = [
  name('Olhos redondos', 'Round eyes'),
  name('Pestanas', 'Lashes'),
  name('Sardas', 'Freckles'),
  name('Olhar calmo', 'Calm eyes'),
  name('Sobrancelhas fortes', 'Strong brows'),
  name('Sinal', 'Beauty mark'),
  name('Bochechas', 'Rosy cheeks'),
  name('Dentes separados', 'Gap teeth'),
];
export const TOPS: readonly Both[] = [
  name('T-shirt', 'T-shirt'),
  name('Camisa de pano', 'Print shirt'),
  name('Camisola com capuz', 'Hoodie'),
  name('Camisola de futebol', 'Football shirt'),
  name('Alças', 'Tank top'),
  name('Às riscas', 'Striped top'),
  name('Jardineiras', 'Overalls'),
  name('Vestido', 'Dress'),
  name('Vestido de pano', 'Print dress'),
  name('Casaco', 'Jacket'),
  name('Camisola de lã', 'Jumper'),
  name('Bata', 'School coat'),
  name('Impermeável', 'Raincoat'),
  name('Túnica bordada', 'Embroidered tunic'),
];
export const BOTTOMS: readonly Both[] = [
  name('Calções', 'Shorts'),
  name('Calções de futebol', 'Football shorts'),
  name('Calças de ganga', 'Jeans'),
  name('Saia', 'Skirt'),
  name('Pano à volta', 'Wrapped cloth'),
  name('Leggings', 'Leggings'),
  name('Calças largas', 'Baggy trousers'),
  name('Fato de treino', 'Tracksuit'),
  name('Saia de pregas', 'Pleated skirt'),
  name('Calças de pano', 'Print trousers'),
];
export const SHOES: readonly Both[] = [
  name('Descalço', 'Barefoot'),
  name('Ténis', 'Trainers'),
  name('Ténis de cano alto', 'High-tops'),
  name('Botas', 'Boots'),
  name('Chinelos', 'Flip-flops'),
  name('Sapatos com meias', 'Shoes and socks'),
  name('Sandálias', 'Sandals'),
  name('Chuteiras', 'Football boots'),
];
export const WEARS: readonly Both[] = [
  name('Nada', 'Nothing'),
  name('Boné', 'Cap'),
  name('Boné para trás', 'Cap, backwards'),
  name('Chapéu de palha', 'Straw hat'),
  name('Gorro', 'Beanie'),
  name('Óculos', 'Glasses'),
  name('Óculos de sol', 'Sunglasses'),
  name('Auscultadores', 'Headphones'),
  name('Coroa', 'Crown'),
  name('Flor', 'Flower'),
  name('Máscara de madeira', 'Wooden mask'),
  name('Fita', 'Headband'),
  name('Óculos de mergulho', 'Goggles'),
  name('Orelhas de gato', 'Cat ears'),
  name('Capacete', 'Helmet'),
  name('Laço', 'Bow'),
  name('Chapéu de festa', 'Party hat'),
  name('Hijab', 'Hijab'),
];
/** Glasses were once among what is worn on the head, and one could not have both. Those two numbers are now these ones. */
export const MOVED: { readonly [wear: number]: number } = { 5: 1, 6: 2 };
export const GLASSES: readonly Both[] = [
  name('Sem óculos', 'No glasses'),
  name('Óculos', 'Glasses'),
  name('Óculos de sol', 'Sunglasses'),
  name('Óculos quadrados', 'Square glasses'),
];
export const BEARDS: readonly Both[] = [
  name('Sem barba', 'No beard'),
  name('Bigode', 'Moustache'),
  name('Pera', 'Goatee'),
  name('Barba rente', 'Stubble'),
  name('Barba curta', 'Short beard'),
  name('Barba cheia', 'Full beard'),
];
export const EARRINGS: readonly Both[] = [
  name('Sem brincos', 'No earrings'),
  name('Argolas', 'Hoops'),
  name('Bolinhas', 'Studs'),
  name('Brincos de missangas', 'Beaded earrings'),
];
/** Bodies are as different as trees are, and each of them stands well. */
export const BUILDS: readonly Both[] = [
  name('Como a acácia', 'Like an acacia'),
  name('Esguio como a palmeira', 'Slender as a palm'),
  name('Redondo como o embondeiro', 'Round as a baobab'),
  name('Largo como a mulemba', 'Broad as a fig tree'),
];
/** What somebody is asked first. All clothes and all hair are for everybody, whatever they say. */
export const GENDERS: readonly Both[] = [
  name('Sem resposta', 'Not answered'),
  name('Homem', 'Man'),
  name('Mulher', 'Woman'),
  name('Prefiro não dizer', 'I would rather not say'),
];
/** Two colours that go together: of the top, and of the rest. */
export const PAIRS: readonly (readonly [string, string])[] = [
  ['#6558E0', '#FEBF32'],
  ['#D9553F', '#F1E7D2'],
  ['#0587AC', '#F6D56B'],
  ['#47944C', '#F4EEE0'],
  ['#F8B734', '#323866'],
  ['#E98095', '#723459'],
  ['#2C6194', '#EF774B'],
  ['#67C9B1', '#483E74'],
  ['#E7DDC8', '#C66846'],
  ['#7A2B56', '#F2C681'],
  ['#DC7533', '#21374E'],
  ['#AC2F3B', '#EBDDB9'],
  ['#5AA8D4', '#F4EEE0'],
  ['#587339', '#FBC959'],
  ['#333961', '#5FCEB3'],
  ['#E8A7CB', '#724AAB'],
  ['#F1EEE7', '#3F69D3'],
  ['#BB6AB4', '#EDE091'],
  ['#128585', '#FFE2CB'],
  ['#F27636', '#6A3F86'],
];

/** The letter of each choice, and how many there are to choose from. */
const LETTERS = [
  ['s', 'skin', SKINS.length],
  ['h', 'hair', HAIRS.length],
  ['k', 'hairColor', HAIR_COLORS.length],
  ['f', 'face', FACES.length],
  ['t', 'top', TOPS.length],
  ['b', 'bottom', BOTTOMS.length],
  ['o', 'shoes', SHOES.length],
  ['w', 'wear', WEARS.length],
  ['n', 'number', 100],
  ['e', 'glasses', GLASSES.length],
  ['m', 'beard', BEARDS.length],
  ['j', 'earrings', EARRINGS.length],
  ['c', 'build', BUILDS.length],
  ['g', 'gender', GENDERS.length],
] as const;
/** Those that are only written when there is something to say. */
const LATER = ['glasses', 'beard', 'earrings', 'build', 'gender'] as const;
const isLater = (k: string) => (LATER as readonly string[]).includes(k);
/** Letters in one look. */
const MOST = 16;
const COLOR = /^#?([0-9a-f]{6})$/i;
const color = (v: unknown, or: string) => {
  const m = COLOR.exec(String(v ?? ''));
  return m ? `#${m[1].toUpperCase()}` : or;
};
const PLAIN: PersonLook = { skin: 2, hair: 1, hairColor: 0, face: 0, top: 0, bottom: 0, shoes: 1, wear: 0, main: PAIRS[0][0], other: PAIRS[0][1] };

export function writeLook(look: PersonLook): string {
  const { newer = {} } = look;
  const said = LETTERS.map(([l, k]) => {
    const n = newer[l] && newer[l].as === look[k] ? newer[l].is : look[k];
    return n === undefined || (n === 0 && isLater(k)) ? '' : `${l}${Math.max(0, Math.round(n))}`;
  });
  const more = Object.keys(newer).filter((l) => !LETTERS.some(([known]) => known === l)).slice(0, MOST - LETTERS.length);
  const choices = [...said, ...more.map((l) => l + newer[l].is)].join('');
  return `1.${choices}.${color(look.main, PLAIN.main).slice(1)}.${color(look.other, PLAIN.other).slice(1)}`;
}

/** Whether it is a look at all: what goes to an account, to a game or to another phone is this and nothing else. */
export const isLook = (v: unknown): v is string => typeof v === 'string' && v.length <= 96 && /^1\.(?:[a-z]\d{1,3}){0,16}\.[0-9A-F]{6}\.[0-9A-F]{6}$/.test(v);

/** Reads what somebody else's app wrote. What is not there, or is not one of ours, is taken from `or`. */
export function readLook(text: unknown, or: PersonLook = PLAIN): PersonLook {
  if (typeof text !== 'string' || text.length > 120) return { ...or };
  const [version, choices = '', main, other] = text.split('.');
  if (version !== '1') return { ...or };
  const it: PersonLook = { ...or, main: color(main, or.main), other: color(other, or.other) };
  // Who says nothing of a beard has none, whoever the rest is taken from.
  for (const k of LATER) delete it[k];
  const newer: { [letter: string]: { is: number; as?: number } } = {};
  for (const [, letter, digits] of choices.matchAll(/([a-z])(\d{1,3})/g)) {
    const known = LETTERS.find(([l]) => l === letter);
    const is = Number(digits);
    delete newer[letter];
    if (!known) newer[letter] = { is };
    else if (is < known[2]) it[known[1]] = is;
    else newer[letter] = { is, as: it[known[1]] };
  }
  if (it.wear in MOVED) Object.assign(it, { glasses: it.glasses || MOVED[it.wear], wear: 0 });
  for (const k of LATER) if (!it[k]) delete it[k];
  if (Object.keys(newer).length) it.newer = newer;
  else delete it.newer;
  return it;
}

/** The same person with something else chosen. What a newer app had under the same letters goes, and the rest of it stays. */
export function withChoice(look: PersonLook, choice: Partial<Omit<PersonLook, 'newer'>>): PersonLook {
  const { newer, ...rest } = look;
  const left = Object.entries(newer ?? {}).filter(([l]) => !LETTERS.some(([known, k]) => known === l && k in choice));
  return { ...rest, ...choice, ...(left.length ? { newer: Object.fromEntries(left) } : {}) };
}

/** Hair, by its number, that is seen more on men or more on women. Only a die looks at it: anybody can choose any of it. */
const HIS = [1, 2, 3, 0, 8, 11, 12, 16, 17, 19];
const HERS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 15, 16, 18];
/** Dresses and skirts, and what a die gives a man in their place. */
const DRESS: { readonly [top: number]: number } = { 7: 1, 8: 13 };
const SKIRT: { readonly [bottom: number]: number } = { 3: 0, 4: 9, 8: 2 };
/**
 * One at random. With the same luck it is the same one. `gender`: for whom, when it is known. It chooses what is thrown more often, and
 * nothing of what can be chosen.
 */
export function anyLook(next: () => number = Math.random, gender = 0): PersonLook {
  const look = someone(next);
  if (gender === 1 || gender === 2) {
    const of = gender === 1 ? HIS : HERS;
    look.hair = of[Math.min(of.length - 1, Math.floor(next() * of.length))];
    if (gender === 1) [look.top, look.bottom, look.wear] = [DRESS[look.top] ?? look.top, SKIRT[look.bottom] ?? look.bottom, look.wear === 9 || look.wear === 15 ? 0 : look.wear];
  }
  const maybe = (often: number, all: readonly unknown[]) => (next() < often ? 1 + Math.min(all.length - 2, Math.floor(next() * (all.length - 1))) : 0);
  const more = { glasses: look.glasses || maybe(0.14, GLASSES), beard: maybe(gender === 1 ? 0.45 : gender === 2 ? 0 : 0.2, BEARDS), earrings: maybe(gender === 1 ? 0.08 : gender === 2 ? 0.55 : 0.25, EARRINGS), build: maybe(0.55, BUILDS), gender };
  for (const k of LATER) if (more[k]) look[k] = more[k];
  return look;
}
/** What everybody has, as it was before there was more to choose: who never chose must not wake up with a beard. */
function someone(next: () => number): PersonLook {
  const one = (n: number) => Math.min(n - 1, Math.floor(next() * n));
  const [main, other] = PAIRS[one(PAIRS.length)];
  // Most people here have dark skin and dark hair, and more than half have nothing on their head.
  const skin = Math.min(7, Math.floor(next() ** 1.7 * 8));
  const hairColor = next() < 0.72 ? one(3) : one(HAIR_COLORS.length);
  const look: PersonLook = {
    skin,
    hair: one(HAIRS.length),
    hairColor,
    face: one(FACES.length),
    top: one(TOPS.length),
    bottom: one(BOTTOMS.length),
    shoes: one(SHOES.length),
    // Sixteen are the ones that there were when these were drawn: one more in this list, and everybody would be another person.
    wear: next() < 0.6 ? 0 : 1 + one(16),
    number: 1 + one(23),
    main,
    other,
  };
  if (look.wear in MOVED) Object.assign(look, { glasses: MOVED[look.wear], wear: 0 });
  return look;
}

/** The look of somebody who has not chosen one: out of their id, so that it is always the same and nobody is the same as somebody else. */
export function lookFor(id: string): PersonLook {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return someone(() => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  });
}
