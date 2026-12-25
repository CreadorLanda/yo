import { chat } from '@zwosocial/mod/chat';

import { DARES, TRUTHS } from './cards';

export type Choice = 'truth' | 'dare';
export type Seat = { id: string; name: string };
type Round = {
  n: number;
  /** Whoever spun, and whoever the bottle picked. */
  asks: string;
  who: string;
  /** Where the bottle points, in degrees, and where it came from. */
  from: number;
  to: number;
  at: number;
  choice?: Choice;
  /** A card of the deck, or what whoever spun wrote. */
  card?: number;
  own?: string;
  end?: 'done' | 'passed';
  claps: string[];
};
export type Circle = { seats: Seat[]; round: Round | null; points: Record<string, number>; used: Record<Choice, number[]> };

export const SEATS_MOST = 10;
export const OWN_MOST = 140;
const NAME_MOST = 24;
export const DECKS = { truth: TRUTHS, dare: DARES } as const;

/** Where a seat is, in degrees from the top. */
export const angleOf = (seat: number, seats: number): number => (seats ? (seat / seats) * 360 : 0);
export const seatOf = (s: Circle, id: string | undefined): Seat | undefined => s.seats.find((x) => x.id === id);
export const isOpen = (s: Circle): boolean => !!s.round && !s.round.end;

/**
 * The circle of a chat. Everybody's phone does the same actions in the same order, so
 * each one looks at who is doing it: a phone that is not as it should be gets nowhere.
 */
export const circle = chat.shared('circle', {
  start: { seats: [], round: null, points: {}, used: { truth: [], dare: [] } } as Circle,
  do: {
    sit(s, by, name: string) {
      const seat = seatOf(s, by.id);
      const said = String(name).trim().slice(0, NAME_MOST) || '?';
      if (seat) seat.name = said;
      else if (s.seats.length < SEATS_MOST) s.seats.push({ id: by.id, name: said });
    },
    leave(s, by) {
      s.seats = s.seats.filter((x) => x.id !== by.id);
      // Whoever it was up to has gone.
      if (s.round && !s.round.end && s.round.who === by.id) s.round.end = 'passed';
    },
    spin(s, by) {
      if (s.seats.length < 2 || !seatOf(s, by.id) || isOpen(s)) return;
      const last = s.round?.who;
      // Not the same one twice, unless there are only two.
      const may = s.seats.filter((x) => s.seats.length === 2 || x.id !== last);
      const who = may[Math.floor(by.random() * may.length)];
      s.round = { n: (s.round?.n ?? 0) + 1, asks: by.id, who: who.id, from: s.round?.to ?? 0, to: angleOf(s.seats.indexOf(who), s.seats.length), at: by.at, claps: [] };
    },
    choose(s, by, choice: Choice) {
      const r = s.round;
      if (!r || r.end || r.choice || r.who !== by.id || (choice !== 'truth' && choice !== 'dare')) return;
      let left = DECKS[choice].map((_, i) => i).filter((i) => !s.used[choice].includes(i));
      if (!left.length) {
        s.used[choice] = [];
        left = DECKS[choice].map((_, i) => i);
      }
      r.choice = choice;
      r.card = left[Math.floor(by.random() * left.length)];
      s.used[choice].push(r.card);
    },
    /** Whoever spun asks something of their own in place of the card. Once. */
    ask(s, by, words: string) {
      const r = s.round;
      const said = String(words).trim().slice(0, OWN_MOST);
      if (r && !r.end && r.choice && !r.own && r.asks === by.id && r.who !== by.id && said) r.own = said;
    },
    end(s, by, done: boolean) {
      const r = s.round;
      if (!r || r.end || !r.choice || r.who !== by.id) return;
      r.end = done === true ? 'done' : 'passed';
      if (r.end === 'done') s.points[by.id] = (s.points[by.id] ?? 0) + 1;
    },
    clap(s, by) {
      const r = s.round;
      if (r?.end === 'done' && r.who !== by.id && !r.claps.includes(by.id)) r.claps.push(by.id);
    },
  },
});

/** The words of the card on the table. */
export function cardOf(s: Circle): { pt: string; en: string } | null {
  const r = s.round;
  if (!r?.choice || r.card === undefined) return null;
  return r.own ? { pt: r.own, en: r.own } : (DECKS[r.choice][r.card] ?? null);
}
