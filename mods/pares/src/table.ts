import { chat } from '@zwosocial/mod/chat';

export type Seat = { id: string; name: string };
export type Table = {
  /** Which one it is: a phone that was away knows that another began. */
  n: number;
  /** What is on each card. */
  cards: number[];
  /** The ones that are turned, by their place: none, one or two. */
  up: number[];
  /** Whose each pair is, by the place of its cards. */
  took: Record<number, string>;
  seats: Seat[];
  /** Whose turn it is, by their seat. */
  turn: number;
  /** When something was last done. */
  at: number;
  /** The two turned last were not the same. */
  missed: boolean;
};

export const SIZES = [8, 12, 18] as const;
export const SEATS_MOST = 6;
/** After this long, somebody else may pass the turn of whoever is not there. */
export const WAITS = 20_000;
const NAME_MOST = 24;

const nameOf = (said: unknown) => String(said).trim().slice(0, NAME_MOST) || '?';
export const isOver = (s: Table): boolean => s.cards.length > 0 && Object.keys(s.took).length === s.cards.length;
export const pairsOf = (s: Table, id: string): number => Object.values(s.took).filter((x) => x === id).length / 2;
export const upNow = (s: Table): Seat | undefined => s.seats[s.turn];
/** The ones with the most pairs: more than one is a tie. */
export function winners(s: Table): Seat[] {
  const most = Math.max(0, ...s.seats.map((x) => pairsOf(s, x.id)));
  return s.seats.filter((x) => pairsOf(s, x.id) === most);
}

export const table = chat.shared('table', {
  start: { n: 0, cards: [], up: [], took: {}, seats: [], turn: 0, at: 0, missed: false } as Table,
  do: {
    deal(s, by, pairs: number, name: string) {
      const size = SIZES.find((x) => x === pairs) ?? SIZES[0];
      // A game that is going on is not taken from those who play it, also by one of them.
      const alone = s.seats.length === 1 && s.seats[0].id === by.id;
      if (s.cards.length && !isOver(s) && !alone && by.at - s.at < WAITS) return;
      const again = isOver(s) && s.seats.some((x) => x.id === by.id);
      const cards = Array.from({ length: size * 2 }, (_, i) => Math.floor(i / 2));
      for (let i = cards.length - 1; i > 0; i--) {
        const j = Math.floor(by.random() * (i + 1));
        [cards[i], cards[j]] = [cards[j], cards[i]];
      }
      s.n++;
      s.cards = cards;
      s.up = [];
      s.took = {};
      s.missed = false;
      s.at = by.at;
      if (again) {
        // The same people, and the next one begins.
        s.turn = s.n % s.seats.length;
      } else {
        s.seats = [{ id: by.id, name: nameOf(name) }];
        s.turn = 0;
      }
    },
    sit(s, by, name: string) {
      if (!s.cards.length || isOver(s) || s.seats.length >= SEATS_MOST || s.seats.some((x) => x.id === by.id)) return;
      s.seats.push({ id: by.id, name: nameOf(name) });
    },
    flip(s, by, place: number) {
      if (!Number.isInteger(place) || isOver(s) || upNow(s)?.id !== by.id || s.cards[place] === undefined || s.took[place] !== undefined) return;
      // The two that did not match stay up until somebody goes on.
      if (s.up.length === 2) s.up = [];
      if (s.up.includes(place)) return;
      s.up.push(place);
      s.at = by.at;
      s.missed = false;
      if (s.up.length < 2) return;
      const [a, b] = s.up;
      if (s.cards[a] === s.cards[b]) {
        s.took[a] = s.took[b] = by.id;
        s.up = [];
      } else {
        s.missed = true;
        s.turn = (s.turn + 1) % s.seats.length;
      }
    },
    /** Whoever leaves gives back their turn, and keeps nothing. */
    leave(s, by) {
      const i = s.seats.findIndex((x) => x.id === by.id);
      if (i < 0 || s.seats.length === 1) return;
      s.seats.splice(i, 1);
      if (i < s.turn) s.turn--;
      s.turn %= s.seats.length;
      if (s.up.length === 1) s.up = [];
    },
    /** The turn of somebody who has not played for a while. */
    pass(s, by) {
      if (isOver(s) || !s.seats.some((x) => x.id === by.id) || upNow(s)?.id === by.id || by.at - s.at < WAITS) return;
      s.up = [];
      s.missed = false;
      s.at = by.at;
      s.turn = (s.turn + 1) % s.seats.length;
    },
  },
});
