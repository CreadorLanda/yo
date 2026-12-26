import { COUNTRY_TABLE } from '@/data/country-table';
import {
  ANIMALS,
  ELEMENTS,
  ERAS,
  GENDERS,
  JOBS,
  LOVES,
  MEETINGS,
  MISSIONS,
  MONEY,
  MONTHS,
  POWERS,
  SIGNS,
  WEAKNESSES,
  WINS,
  YEAR_LOVES,
  YEAR_WORDS,
  type Word,
} from '@/data/effect-words';

/**
 * The effects of the camera: a line of questions goes by, and each one stops
 * to be answered by chance while the person watches (#effects in
 * docs/features/stories-v2.md).
 *
 * What is asked and what can come out is here. How it moves is `effect-motion`
 * and how it is drawn is `effect-sheets`; neither knows one deck from another.
 */

export type EffectId = 'next_life' | 'my_year' | 'secret_hero' | 'soulmate';

/** Glyph names of Ionicons, drawn inside each stop of the line. */
export type EffectIcon =
  | 'airplane'
  | 'barbell'
  | 'briefcase'
  | 'calendar'
  | 'cash'
  | 'earth'
  | 'flame'
  | 'flash'
  | 'heart'
  | 'hourglass'
  | 'location'
  | 'male-female'
  | 'paw'
  | 'planet'
  | 'resize'
  | 'rocket'
  | 'sparkles'
  | 'star'
  | 'text'
  | 'trophy'
  | 'warning';

type Answer =
  | readonly Word[]
  | 'letter'
  /** A number between the two, with what it is counted in (`effects.unit_…`). */
  | { from: number; to: number; unit: 'years' | 'cm' | 'kg' };

type Question = { icon: EffectIcon; /** Under `effects.q_`. */ label: string; answer: Answer };

export type EffectDeck = { id: EffectId; icon: EffectIcon; questions: readonly Question[] };

const COUNTRIES: readonly Word[] = COUNTRY_TABLE.map(([, , pt, en]) => [pt, en]);

export const EFFECT_DECKS: readonly EffectDeck[] = [
  {
    id: 'next_life',
    icon: 'planet',
    questions: [
      { icon: 'male-female', label: 'gender', answer: GENDERS },
      { icon: 'hourglass', label: 'age', answer: { from: 18, to: 99, unit: 'years' } },
      { icon: 'resize', label: 'height', answer: { from: 140, to: 210, unit: 'cm' } },
      { icon: 'barbell', label: 'weight', answer: { from: 45, to: 120, unit: 'kg' } },
      { icon: 'briefcase', label: 'job', answer: JOBS },
      { icon: 'earth', label: 'country', answer: COUNTRIES },
      { icon: 'heart', label: 'love', answer: LOVES },
      { icon: 'text', label: 'first_letter', answer: 'letter' },
    ],
  },
  {
    id: 'my_year',
    icon: 'calendar',
    questions: [
      { icon: 'calendar', label: 'lucky_month', answer: MONTHS },
      { icon: 'airplane', label: 'trip', answer: COUNTRIES },
      { icon: 'trophy', label: 'win', answer: WINS },
      { icon: 'heart', label: 'love', answer: YEAR_LOVES },
      { icon: 'cash', label: 'money', answer: MONEY },
      { icon: 'sparkles', label: 'word', answer: YEAR_WORDS },
    ],
  },
  {
    id: 'secret_hero',
    icon: 'flash',
    questions: [
      { icon: 'flash', label: 'power', answer: POWERS },
      { icon: 'warning', label: 'weakness', answer: WEAKNESSES },
      { icon: 'paw', label: 'animal', answer: ANIMALS },
      { icon: 'flame', label: 'element', answer: ELEMENTS },
      { icon: 'hourglass', label: 'era', answer: ERAS },
      { icon: 'rocket', label: 'mission', answer: MISSIONS },
    ],
  },
  {
    id: 'soulmate',
    icon: 'heart',
    questions: [
      { icon: 'text', label: 'first_letter', answer: 'letter' },
      { icon: 'star', label: 'sign', answer: SIGNS },
      { icon: 'briefcase', label: 'job', answer: JOBS },
      { icon: 'earth', label: 'country', answer: COUNTRIES },
      { icon: 'location', label: 'meeting', answer: MEETINGS },
      { icon: 'calendar', label: 'month', answer: MONTHS },
    ],
  },
];

export type EffectRow = { icon: EffectIcon; label: string; value: string };

/**
 * One go of an effect, with what came out already in it. It is chosen before
 * the camera starts, so that the preview, the editor and the finished video
 * all say the same, and it travels with the clip.
 */
export type EffectTake = { id: EffectId; title: string; rows: readonly EffectRow[] };

type Translate = (key: string, options?: Record<string, unknown>) => string;

/** The year it is about: in the last weeks of one, people ask about the next. */
export function effectYear(now: Date): number {
  return now.getMonth() >= 10 ? now.getFullYear() + 1 : now.getFullYear();
}

export function effectTitle(id: EffectId, t: Translate, now = new Date()): string {
  return t(`effects.deck_${id}`, { year: effectYear(now) });
}

/** `below` is a whole number from 0 up to, and not including, the one it is given. */
export function rollEffect(
  id: EffectId,
  t: Translate,
  locale: string,
  now = new Date(),
  below: (n: number) => number = (n) => Math.floor(Math.random() * n),
): EffectTake {
  const deck = EFFECT_DECKS.find((d) => d.id === id) ?? EFFECT_DECKS[0];
  const side = locale.startsWith('pt') ? 0 : 1;
  const land = (answer: Answer): string => {
    if (answer === 'letter') return String.fromCharCode(65 + below(26));
    if ('unit' in answer) return t(`effects.unit_${answer.unit}`, { n: answer.from + below(answer.to - answer.from + 1) });
    return answer[below(answer.length)][side];
  };
  return {
    id: deck.id,
    title: effectTitle(deck.id, t, now),
    rows: deck.questions.map((q) => ({ icon: q.icon, label: t(`effects.q_${q.label}`), value: land(q.answer) })),
  };
}
