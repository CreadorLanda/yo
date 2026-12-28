// Who everybody is: whoever shoots is the character that they made in Zwo, and the rest are other people in each play, always the
// same ones in the same play, so that two phones see the same match.
import { BUILDS, HAIR_COLORS, HAIRS, lookFor, readLook, SKINS, WEARS, type PersonLook } from '../../../sdk/world/src/look.ts';
import { mix, type Lab } from '../../sdk/color';
import { FOES, MATES } from './act';
import { HAIR, hex, SKIN, type Look } from './look';
import type { Ear, Face, Glass, Hair, Hat, Sex } from './people';
import { random } from './shape';

export type Wear = {
  face: Face;
  hair: Hair;
  hairColor: Lab;
  hat: Hat | null;
  glasses: Glass | null;
  earrings: Ear | null;
  /** 0 is none, and the rest as in the list of Zwo: moustache, goatee, stubble, short, full. */
  beard: number;
  skin: Lab;
  /** The two colours of what is worn on the head. */
  main: Lab;
  other: Lab;
  shirt: Lab;
  shorts: Lab;
  /** Collar, cuffs, the side of the shorts and the top of the socks. */
  trim: Lab;
  /** Barefoot without them. */
  shoe: Lab | null;
  /** On the back, from 0 to 99, or none. */
  number: number | null;
  digits: Lab;
  /** How tall, for somebody of the size that the play says. */
  size: number;
  /** Gloves, long sleeves, and the band of cloth round the chest. */
  keeper?: boolean;
};
/** Which body: 1 is a man and 2 a woman, as in a look. */
export type Body = 1 | 2;
/** Whoever shoots. Without a look it is one of ours. */
export type Hero = { look: PersonLook; body: Body } | null;

const MEN: readonly Face[] = ['kiame', 'zeca', 'edson', 'beto', 'nelo', 'tito', 'dito', 'rui'];
const WOMEN: readonly Face[] = ['nayma', 'luena', 'ngueve', 'zola', 'mila', 'rosa', 'bela', 'teta'];
/** The hair of the list of Zwo, in its order. */
export const HAIR_OF: readonly Hair[] = ['bald', 'buzz', 'top', 'afro', 'cloud', 'puffs', 'puff', 'braids', 'rows', 'beads', 'knots', 'twists', 'locks', 'wrap', 'long', 'bob', 'curls', 'short', 'tail', 'hawk'];
/** What is on the head, in the order of that list. Glasses have a list of their own, and a mask would hide who it is. */
export const HAT_OF: readonly (Hat | null)[] = [null, 'cap', 'back', 'straw', 'beanie', null, null, 'phones', 'crown', 'flower', null, 'band', 'goggles', 'cat', 'helmet', 'bow', 'party', 'hijab'];
const GLASS_OF: readonly (Glass | null)[] = [null, 'round', 'sun', 'square'];
const EAR_OF: readonly (Ear | null)[] = [null, 'hoops', 'studs', 'beads'];
if (HAIR_OF.length !== HAIRS.length || HAT_OF.length !== WEARS.length) throw new Error('There is something new to wear.');

/** The body of somebody who said nothing of it, or would rather not: out of their id, so that it is the same on every phone. */
export function bodyOf(id: string): Body {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return ((h >>> 9) & 1) === 0 ? 1 : 2;
}
/** What a phone says that somebody chose here, when it says so. */
export const readBody = (v: unknown): Body | undefined => (v === 1 || v === 2 ? v : undefined);
/** Somebody who plays. What they said in Zwo comes before what they chose here. */
export function heroOf(id: string, look: string | undefined, here?: Body): NonNullable<Hero> {
  const it = look ? readLook(look) : lookFor(id);
  return { look: it, body: readBody(it.gender) ?? here ?? bodyOf(id) };
}

type Kit = Pick<Wear, 'shirt' | 'shorts' | 'trim' | 'digits'>;
const kits = (l: Look): Record<'ours' | 'theirs', Kit> => ({
  ours: { shirt: l.main, shorts: l.paper, trim: l.gold, digits: l.main[0] > 0.8 ? l.ink : l.paper },
  theirs: { shirt: l.foe, shorts: l.foeTrim, trim: mix(l.foeTrim, l.main, 0.25), digits: l.foeTrim },
});

/** The character of a person in the kit of the team. The colours of the team stay, or nobody would know who is who. */
export function dressed(hero: NonNullable<Hero>, l: Look): Wear {
  const { look, body } = hero,
    hat = HAT_OF[look.wear] ?? null,
    faces = body === 2 ? WOMEN : MEN;
  return {
    face: faces[look.face % faces.length],
    // Under a cloth that covers it all there is no hair to be seen.
    hair: hat === 'hijab' ? 'bald' : (HAIR_OF[look.hair] ?? 'buzz'),
    hairColor: hex(HAIR_COLORS[look.hairColor] ?? HAIR_COLORS[0]),
    hat,
    glasses: GLASS_OF[look.glasses ?? 0] ?? null,
    earrings: hat === 'hijab' || hat === 'helmet' ? null : (EAR_OF[look.earrings ?? 0] ?? null),
    beard: look.beard ?? 0,
    skin: hex(SKINS[look.skin] ?? SKINS[2]),
    main: hex(look.main),
    other: hex(look.other),
    ...kits(l).ours,
    shoe: look.shoes === 0 ? null : hex(look.other),
    number: look.number ?? 10,
    size: [1, 1.03, 0.97, 1][(look.build ?? 0) % BUILDS.length] * (body === 2 ? 0.975 : 1),
  };
}

/** The hair that is seen in the street, more often what comes more often. */
const HIS: readonly Hair[] = ['top', 'top', 'curls', 'curls', 'buzz', 'buzz', 'buzz', 'afro', 'rows', 'locks', 'twists', 'short', 'hawk', 'bald', 'knots'];
const HERS: readonly Hair[] = ['braids', 'braids', 'beads', 'rows', 'puffs', 'puff', 'puff', 'afro', 'twists', 'knots', 'tail', 'long', 'bob', 'wrap', 'curls', 'locks', 'buzz'];
const HATS: readonly Hat[] = ['cap', 'cap', 'back', 'straw', 'beanie', 'phones', 'flower', 'hijab'];

/** Everybody but whoever shoots, in the order of the actors: mates, the other side, who keeps the goal, and who watches. */
export function others(play: number, fans: number, hero: Wear, l: Look): Wear[] {
  const luck = random(play * 7919 + 13),
    one = <T>(all: readonly T[]) => all[Math.min(all.length - 1, Math.floor(luck() * all.length))],
    mixed = <T>(all: readonly T[]) => {
      const a = [...all];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(luck() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
  const kit = kits(l),
    skins = [...SKIN, SKIN[0], SKIN[1], hex(SKINS[4]), hex(SKINS[5])],
    // Whoever has the face or the hair of the one who shoots gives it up. Both phones know who that is.
    faces = mixed([...MEN, ...WOMEN]),
    hairs: Record<Sex, Hair[]> = { m: mixed(HIS), f: mixed(HERS) };
  let taken = 0;
  const somebody = (): Omit<Wear, keyof Kit | 'shoe' | 'number'> => {
    let face = faces[taken++ % faces.length];
    if (face === hero.face) face = faces[taken++ % faces.length];
    const her = WOMEN.includes(face),
      pool = hairs[her ? 'f' : 'm'],
      hair = pool.splice(pool.findIndex((h) => h !== hero.hair), 1)[0] ?? one(her ? HERS : HIS);
    return {
      face,
      hair,
      hairColor: luck() < 0.86 ? one(HAIR) : one([hex(HAIR_COLORS[2]), hex(HAIR_COLORS[3]), hex(HAIR_COLORS[5])]),
      hat: null,
      glasses: null,
      earrings: her && luck() < 0.55 ? one(['hoops', 'studs', 'beads'] as const) : null,
      beard: her || luck() < 0.5 ? 0 : 1 + Math.floor(luck() * 5),
      skin: one(skins),
      main: l.main,
      other: l.gold,
      size: 0.965 + 0.06 * luck() - (her ? 0.015 : 0),
    };
  };
  const player = (side: 'ours' | 'theirs', shoes: readonly Lab[], n: number): Wear => {
    const it = somebody();
    return { ...it, ...kit[side], hat: luck() < 0.14 ? 'band' : null, main: kit[side].trim, other: kit[side].shirt, shoe: luck() < 0.2 ? null : one(shoes), number: n };
  };
  const shirts = (own: number | null) => mixed([2, 3, 4, 5, 6, 7, 8, 9, 10, 11]).filter((n) => n !== own),
    ours = shirts(hero.number),
    theirs = shirts(null);
  return [
    ...Array.from({ length: MATES }, (_, i) => player('ours', [l.gold, l.paper, l.ink], ours[i])),
    ...Array.from({ length: FOES }, (_, i) => player('theirs', [l.ink, l.gold, l.paper, l.foeTrim], theirs[i])),
    keeper(l),
    ...Array.from({ length: fans }, (_, i): Wear => {
      const it = somebody(),
        shirt = [l.gold, l.paper, l.main, mix(l.main, l.paper, 0.55)][Math.floor(luck() * 4)],
        hat = luck() < 0.42 ? one(HATS) : null,
        her = WOMEN.includes(it.face);
      return {
        ...it,
        hat: hat === 'flower' || hat === 'hijab' ? (her ? hat : null) : hat,
        hair: her && hat === 'hijab' ? 'bald' : it.hair,
        glasses: luck() < 0.22 ? one(['round', 'sun', 'square'] as const) : null,
        shirt,
        shorts: l.foeTrim,
        trim: l.paper,
        main: one([l.main, l.gold, l.foeTrim, l.wall]),
        other: one([l.paper, l.gold]),
        shoe: null,
        number: null,
        digits: l.paper,
        size: 0.88 + 0.03 * (i % 3) + 0.02 * luck(),
      };
    }),
  ];
}
const plain = { hat: null, glasses: null, earrings: null, beard: 0, size: 1 } as const;
/** Manel, always the same one. */
const keeper = (l: Look): Wear => ({
  ...plain, face: 'manel', hair: 'bald', hairColor: HAIR[0], beard: 4, skin: SKIN[0], main: l.gold, other: l.ink,
  shirt: l.gold, shorts: l.ink, trim: l.ink, shoe: l.paper, number: 1, digits: l.ink, keeper: true,
});
/** The one of ours who shoots when nobody else does: on the card, and until it is known who plays. */
export const ourOwn = (l: Look): Wear => ({ ...plain, face: 'kiame', hair: 'top', hairColor: HAIR[0], skin: SKIN[0], main: l.main, other: l.gold, ...kits(l).ours, shoe: l.gold, number: 10 });
