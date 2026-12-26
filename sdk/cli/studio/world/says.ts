import { WHERES } from './wheres.ts';
import type { Does } from '../../../world/src/format.ts';
import type { Both, V3 } from '../../../world/src/piece.ts';
import type { Doing } from '../../src/world/things.ts';
import type { IconName } from '../drawn.ts';

/**
 * What things do, said as somebody would say it: a sentence, with its few numbers inside it. Each part of a sentence that can
 * be changed says how it is read out of what the thing does and how it is put back.
 */
type Any = Record<string, unknown>;
export type Part =
  | string
  | { kind: 'number'; get(d: Any): number; set(d: Any, v: number): Any; min: number; max: number; step: number; unit: string; far?: number }
  | { kind: 'one'; get(d: Any): string; set(d: Any, v: string): Any; of: readonly { id: string; name: Both }[] }
  /** Another thing, by its name. `like`: which ones are offered first. */
  | { kind: 'thing'; get(d: Any): string; set(d: Any, v: string): Any; like: Doing }
  | { kind: 'text'; get(d: Any): string; set(d: Any, v: string): Any; most: number; hint: Both };
export type Said = {
  icon: IconName;
  /** On the list of what it could do. */
  name: Both;
  /** What it begins with. */
  start(high: number): Any;
  pt: (d: Any) => Part[];
  en: (d: Any) => Part[];
};

const field = (k: string, min: number, max: number, step: number, unit: string, usual = 0): Part => ({
  kind: 'number',
  get: (d) => (typeof d[k] === 'number' ? (d[k] as number) : usual),
  set: (d, v) => ({ ...d, [k]: v }),
  ...{ min, max, step, unit },
});
const seconds = (k: string, min = 0.2, usual = 0) => field(k, min, 60, 0.1, 's', usual);
const one = (k: string, usual: string, of: Record<string, [string, string]>): Part => ({
  kind: 'one',
  get: (d) => (typeof d[k] === 'string' ? (d[k] as string) : usual),
  set: (d, v) => ({ ...d, [k]: v }),
  of: Object.entries(of).map(([id, [pt, en]]) => ({ id, name: { pt, en } })),
});
const long = (v: unknown) => (Array.isArray(v) ? Math.hypot(...(v as V3)) : 0);
/** How far, and which way: the way that a line in the world shows, with a word for it. */
const far = (max: number, unit = 'm'): Part => ({
  kind: 'number',
  get: (d) => Math.round(long(d.by) * 100) / 100,
  set: (d, v) => {
    const by = (d.by as V3 | undefined) ?? [0, 1, 0];
    const k = v / (long(by) || 1);
    return { ...d, by: long(by) ? by.map((n) => Math.round(n * k * 100) / 100) : [0, v, 0] };
  },
  ...{ min: 0.1, max, step: 0.25, unit },
});
const where: Part = {
  kind: 'one',
  get: (d) => WHERES.nearest((d.by as V3 | undefined) ?? [0, 1, 0]),
  set: (d, v) => ({ ...d, by: WHERES.of(v, long(d.by) || 1) }),
  of: WHERES.all,
};
const spinning = (yes: (d: Any) => boolean, flip: (d: Any) => Any, names: [Both, Both]): Part => ({
  kind: 'one',
  get: (d) => (yes(d) ? 'a' : 'b'),
  set: (d, v) => ((v === 'a') === yes(d) ? d : flip(d)),
  of: [
    { id: 'a', name: names[0] },
    { id: 'b', name: names[1] },
  ],
});
const gives = (d: Any): [string, number] => {
  const [first] = Object.entries((d.gives as Record<string, number> | undefined) ?? {});
  return first ?? ['', 1];
};
const given: Part = { kind: 'number', get: (d) => gives(d)[1], set: (d, v) => ({ ...d, gives: { [gives(d)[0] || 'pontos']: v } }), min: -99, max: 999, step: 1, unit: '' };
const givenWhat: Part = { kind: 'text', get: (d) => gives(d)[0], set: (d, v) => ({ ...d, gives: v ? { [v]: gives(d)[1] } : {} }), most: 24, hint: { pt: 'pontos', en: 'points' } };
const comesBack = (yes: Both, no: Both): Part => ({
  kind: 'one',
  get: (d) => (d.back === undefined ? 'no' : 'yes'),
  set: (d, v) => (v === 'no' ? Object.fromEntries(Object.entries(d).filter(([k]) => k !== 'back')) : { ...d, back: d.back ?? 8 }),
  of: [
    { id: 'yes', name: yes },
    { id: 'no', name: no },
  ],
});
const words = (l: 'pt' | 'en'): Part => ({
  kind: 'text',
  get: (d) => (d.text as Both | undefined)?.[l] ?? '',
  // The other language has the same words until somebody writes its own.
  set: (d, v) => {
    const was = (d.text as Both | undefined) ?? { pt: '', en: '' };
    const other = l === 'pt' ? 'en' : 'pt';
    return { ...d, text: { pt: '', en: '', [l]: v, [other]: was[other] && was[other] !== was[l] ? was[other] : v } };
  },
  most: 200,
  hint: { pt: 'o que diz', en: 'what it says' },
});
const when: Part = {
  kind: 'one',
  get: (d) => (typeof d.when === 'object' ? 'has' : String(d.when ?? 'near')),
  set: (d, v) => ({ ...d, when: v === 'has' ? { moedas: 5 } : v }),
  of: [
    { id: 'near', name: { pt: 'alguém chega perto', en: 'somebody comes near' } },
    { id: 'button', name: { pt: 'carregam no botão', en: 'its button is pressed' } },
    { id: 'has', name: { pt: 'alguém tem', en: 'somebody has' } },
  ],
};
const priced = (d: Any): Part[] =>
  typeof d.when === 'object' && d.when
    ? [
        { kind: 'number', get: (x) => Object.values((x.when as Record<string, number>) ?? {})[0] ?? 1, set: (x, v) => ({ ...x, when: { [Object.keys(x.when as object)[0] ?? 'moedas']: v } }), min: 1, max: 999, step: 1, unit: '' },
        { kind: 'text', get: (x) => Object.keys((x.when as object) ?? {})[0] ?? '', set: (x, v) => ({ ...x, when: { [v || 'moedas']: Object.values(x.when as Record<string, number>)[0] ?? 1 } }), most: 24, hint: { pt: 'moedas', en: 'moedas' } },
      ]
    : [];

export const SAYS: { [K in Doing]?: Said } = {
  move: {
    icon: 'sync',
    name: { pt: 'Vai e vem', en: 'Goes and comes' },
    start: () => ({ by: [0, 3, 0], in: 3, wait: 0.5 }),
    pt: () => ['Vai', far(80), where, 'em', seconds('in'), 'e', one('way', 'back', { back: ['volta', 'comes back'], loop: ['recomeça', 'begins again'], once: ['fica lá', 'stays there'] }), ', à espera', seconds('wait', 0)],
    en: () => ['Goes', far(80), where, 'in', seconds('in'), 'and', one('way', 'back', { back: ['volta', 'comes back'], loop: ['recomeça', 'begins again'], once: ['fica lá', 'stays there'] }), ', waiting', seconds('wait', 0)],
  },
  spin: {
    icon: 'refresh',
    name: { pt: 'Roda', en: 'Spins' },
    start: () => ({ in: 4 }),
    pt: () => ['Dá uma volta em', turnIn, AROUND, SIDE],
    en: () => ['Turns once in', turnIn, AROUND, SIDE],
  },
  swing: {
    icon: 'bell',
    name: { pt: 'Balança', en: 'Swings' },
    start: () => ({ angle: 45, in: 3 }),
    pt: () => ['Balança', field('angle', -180, 180, 5, '°'), one('around', 'z', { z: ['para os lados', 'from side to side'], x: ['para a frente', 'back and forth'] }), 'em', seconds('in', 0.4)],
    en: () => ['Swings', field('angle', -180, 180, 5, '°'), one('around', 'z', { z: ['para os lados', 'from side to side'], x: ['para a frente', 'back and forth'] }), 'in', seconds('in', 0.4)],
  },
  blink: {
    icon: 'eyeOff',
    name: { pt: 'Aparece e desaparece', en: 'Comes and goes' },
    start: () => ({ on: 2, off: 1.5 }),
    pt: () => ['Está lá', seconds('on'), 'e desaparece', seconds('off')],
    en: () => ['Is there for', seconds('on'), 'and gone for', seconds('off')],
  },
  crumble: {
    icon: 'fall',
    name: { pt: 'Cai quando a pisam', en: 'Falls when stepped on' },
    start: () => ({ after: 0.7, back: 4 }),
    pt: () => ['Cai', seconds('after', 0, 0.7), 'depois de a pisarem, e volta em', seconds('back', 0.5, 4)],
    en: () => ['Falls', seconds('after', 0, 0.7), 'after it is stepped on, and is back in', seconds('back', 0.5, 4)],
  },
  bounce: {
    icon: 'raise',
    name: { pt: 'Atira para cima', en: 'Throws people up' },
    start: () => ({ high: 6 }),
    pt: () => ['Atira quem a pisa', field('high', 0.5, 40, 0.5, 'm'), 'para cima'],
    en: () => ['Throws whoever steps on it', field('high', 0.5, 40, 0.5, 'm'), 'up'],
  },
  push: {
    icon: 'right',
    name: { pt: 'Empurra', en: 'Pushes' },
    start: () => ({ by: [0, 0, 4] }),
    pt: () => ['Empurra', where, 'a', far(40, 'm/s')],
    en: () => ['Pushes', where, 'at', far(40, 'm/s')],
  },
  slip: {
    icon: 'water',
    name: { pt: 'Escorrega', en: 'Is slippery' },
    start: () => ({ much: 0.8 }),
    pt: () => ['Escorrega', { kind: 'number', get: (d) => Math.round(((d.much as number | undefined) ?? 0.8) * 100), set: (d, v) => ({ ...d, much: v / 100 }), min: 5, max: 100, step: 5, unit: '%' }],
    en: () => ['Slips', { kind: 'number', get: (d) => Math.round(((d.much as number | undefined) ?? 0.8) * 100), set: (d, v) => ({ ...d, much: v / 100 }), min: 5, max: 100, step: 5, unit: '%' }],
  },
  take: {
    icon: 'star',
    name: { pt: 'Apanha-se', en: 'Can be taken' },
    start: () => ({ gives: { moedas: 1 }, back: 8 }),
    pt: (d) => ['Quem lhe toca ganha', given, givenWhat, ', e ela', comesBack({ pt: 'volta em', en: 'is back in' }, { pt: 'não volta', en: 'does not come back' }), ...(d.back === undefined ? [] : [seconds('back')])],
    en: (d) => ['Whoever touches it gets', given, givenWhat, ', and it', comesBack({ pt: 'volta em', en: 'is back in' }, { pt: 'não volta', en: 'does not come back' }), ...(d.back === undefined ? [] : [seconds('back')])],
  },
  check: {
    icon: 'flag',
    name: { pt: 'Volta-se aqui', en: 'People come back here' },
    start: () => ({ n: 1 }),
    pt: () => ['É o lugar', field('n', 0, 999, 1, ''), 'a que volta quem cai'],
    en: () => ['Is place', field('n', 0, 999, 1, ''), 'that whoever falls comes back to'],
  },
  hurt: {
    icon: 'warning',
    name: { pt: 'Magoa', en: 'Hurts' },
    start: () => ({ how: 'back' }),
    pt: () => ['Quem lhe toca', one('how', 'back', { back: ['volta atrás', 'goes back'], out: ['sai da ronda', 'is out of the round'] })],
    en: () => ['Whoever touches it', one('how', 'back', { back: ['volta atrás', 'goes back'], out: ['sai da ronda', 'is out of the round'] })],
  },
  finish: { icon: 'trophy', name: { pt: 'É a meta', en: 'Is the finish' }, start: () => ({}), pt: () => ['É a meta: quem aqui chega, chegou'], en: () => ['Is the finish: whoever gets here has arrived'] },
  send: {
    icon: 'exit',
    name: { pt: 'Leva a outro lado', en: 'Leads somewhere else' },
    start: () => ({ to: '' }),
    pt: () => ['Leva a', { kind: 'thing', get: (d) => String(d.to ?? ''), set: (d, v) => ({ ...d, to: v }), like: 'send' }],
    en: () => ['Leads to', { kind: 'thing', get: (d) => String(d.to ?? ''), set: (d, v) => ({ ...d, to: v }), like: 'send' }],
  },
  opens: {
    icon: 'unlock',
    name: { pt: 'Abre', en: 'Opens' },
    start: (high) => ({ by: [0, Math.round(high * 10) / 10, 0], when: 'near', stays: 3 }),
    pt: (d) => ['Abre quando', when, ...priced(d), ', vai', far(50), where, 'e fica aberta', seconds('stays', 0.2, 3)],
    en: (d) => ['Opens when', when, ...priced(d), ', goes', far(50), where, 'and stays open', seconds('stays', 0.2, 3)],
  },
  button: {
    icon: 'link',
    name: { pt: 'É um botão', en: 'Is a button' },
    start: () => ({ for: '' }),
    pt: () => ['É um botão, e abre', { kind: 'thing', get: (d) => String(d.for ?? ''), set: (d, v) => ({ ...d, for: v }), like: 'opens' }],
    en: () => ['Is a button, and opens', { kind: 'thing', get: (d) => String(d.for ?? ''), set: (d, v) => ({ ...d, for: v }), like: 'opens' }],
  },
  says: {
    icon: 'chat',
    name: { pt: 'Diz alguma coisa', en: 'Says something' },
    start: () => ({ text: { pt: 'Olá', en: 'Hello' }, near: 3 }),
    pt: () => ['Diz', words('pt'), 'a quem chega a', field('near', 0.5, 60, 0.5, 'm', 3)],
    en: () => ['Says', words('en'), 'to whoever is within', field('near', 0.5, 60, 0.5, 'm', 3)],
  },
  sits: { icon: 'person', name: { pt: 'Dá para sentar', en: 'Is to sit on' }, start: () => ({}), pt: () => ['Dá para sentar'], en: () => ['People sit on it'] },
  climbs: { icon: 'ramp', name: { pt: 'Dá para trepar', en: 'Is to climb' }, start: () => ({}), pt: () => ['Dá para trepar'], en: () => ['People climb it'] },
  rides: {
    icon: 'speed',
    name: { pt: 'Conduz-se', en: 'Is to ride' },
    start: () => ({ speed: 12, seats: 2, kind: 'car' }),
    pt: () => ['Conduz-se', one('kind', 'car', { car: ['no chão', 'on the ground'], boat: ['na água', 'on the water'], kite: ['no ar', 'in the air'] }), 'até', field('speed', 1, 60, 1, 'm/s', 14), ', com', field('seats', 1, 8, 1, 'lugares', 2)],
    en: () => ['Is ridden', one('kind', 'car', { car: ['no chão', 'on the ground'], boat: ['na água', 'on the water'], kite: ['no ar', 'in the air'] }), 'up to', field('speed', 1, 60, 1, 'm/s', 14), ', with', field('seats', 1, 8, 1, 'seats', 2)],
  },
  sound: {
    icon: 'loud',
    name: { pt: 'Faz um som', en: 'Makes a sound' },
    start: () => ({ file: 'som.mp3', near: 12 }),
    pt: () => ['Ouve-se', { kind: 'text', get: (d) => String(d.file ?? ''), set: (d, v) => ({ ...d, file: v }), most: 200, hint: { pt: 'som.mp3, da pasta public', en: 'sound.mp3, in the folder public' } }, 'até', field('near', 1, 200, 1, 'm', 12)],
    en: () => ['Is heard,', { kind: 'text', get: (d) => String(d.file ?? ''), set: (d, v) => ({ ...d, file: v }), most: 200, hint: { pt: 'som.mp3, da pasta public', en: 'sound.mp3, in the folder public' } }, 'up to', field('near', 1, 200, 1, 'm', 12)],
  },
};
/** In the order that somebody would look for them. */
export const ORDER = (['move', 'spin', 'swing', 'bounce', 'take', 'check', 'finish', 'crumble', 'blink', 'opens', 'button', 'send', 'says', 'hurt', 'push', 'slip', 'sits', 'climbs', 'rides', 'sound'] as const satisfies (keyof Does)[]) as readonly Doing[];

const turnIn: Part = { kind: 'number', get: (d) => Math.abs((d.in as number | undefined) ?? 4), set: (d, v) => ({ ...d, in: ((d.in as number | undefined) ?? 4) < 0 ? -v : v }), min: 0.4, max: 120, step: 0.1, unit: 's' };
const AROUND = one('around', 'y', { y: ['como um pião', 'like a top'], z: ['como uma roda', 'like a wheel'], x: ['como um rolo', 'like a roller'] });
const SIDE = spinning(
  (d) => ((d.in as number | undefined) ?? 4) >= 0,
  (d) => ({ ...d, in: -((d.in as number | undefined) ?? 4) }),
  [
    { pt: 'para a esquerda', en: 'to the left' },
    { pt: 'para a direita', en: 'to the right' },
  ],
);
