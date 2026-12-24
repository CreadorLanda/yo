import type { FrenchCard, SuecaView } from '@/data/api/play';

/** What the Sueca table works out for itself. The rules are the server's (engine/sueca.go). */

/** From the weakest to the strongest: the seven, the manilha, is second only to the ace. */
const ORDER = [2, 3, 4, 5, 6, 12, 11, 13, 7, 14];
export const suecaWorth = (c: Pick<FrenchCard, 'rank'>) => ORDER.indexOf(c.rank);

const POINTS: Record<number, number> = { 14: 11, 7: 10, 13: 4, 11: 3, 12: 2 };
/** What a card counts for whoever takes it. A deck has 120. */
export const suecaPoints = (c: Pick<FrenchCard, 'rank'>) => POINTS[c.rank] ?? 0;
export const pointsIn = (cards: readonly { card: FrenchCard }[]) => cards.reduce((n, p) => n + suecaPoints(p.card), 0);

/** Which pair is mine, and who is in each. Someone who only watches sees the first as theirs. */
export function suecaSides(view: Pick<SuecaView, 'seats'>, me: string): { seated: boolean; mine: 0 | 1; pairs: [string[], string[]]; partner?: string } {
  const at = view.seats.findIndex((s) => s.user_id === me);
  const pair = (n: number) => view.seats.filter((_, i) => i % 2 === n).map((s) => s.user_id);
  const mine = at > 0 && at % 2 === 1 ? 1 : 0;
  return { seated: at >= 0, mine, pairs: [pair(0), pair(1)], partner: at >= 0 ? view.seats[(at + 2) % view.seats.length]?.user_id : undefined };
}

/** The same four in the next of the three ways there are to pair them. Whoever is past the fourth seat only waits. */
export function turnPairs<T>(people: readonly T[]): T[] {
  const [a, b, c, d, ...rest] = people;
  return people.length < 4 ? [...people] : [a, c, d, b, ...rest];
}
