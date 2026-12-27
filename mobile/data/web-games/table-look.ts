import type { PlayPerson, WebTable, WebTableCard } from '@/data/api/play';

/**
 * How a table of a web game is shown: who plays, who watches, who has no
 * network now, what is worth a word on the strip, and what a card says. Pure.
 */
export type Someone = {
  person: PlayPerson;
  /** Null for whoever watches. */
  seat: number | null;
  /** Not when it is their network that is gone, and their seat is kept. */
  here: boolean;
  mine: boolean;
};

export const seatOf = (table: { web: { seats: number } }, p: { seat: number }): number | null => (p.seat < table.web.seats ? p.seat : null);

/** Everybody at a table: whoever plays, by seat, and then whoever watches. `here` is left out until this phone knows. */
export function peopleAt(table: WebTable, me: string, here?: ReadonlySet<string>): Someone[] {
  return [...table.people]
    .sort((a, b) => a.seat - b.seat)
    .map((person) => ({
      person,
      seat: seatOf(table, person),
      here: person.user_id === me || !here || here.has(person.user_id) || seatOf(table, person) === null,
      mine: person.user_id === me,
    }));
}

/** Whether somebody who only watches could play. */
export const freeSeat = (table: WebTable): boolean => peopleAt(table, '').filter((p) => p.seat !== null).length < table.web.seats;

export type News = { what: 'came' | 'left' | 'fell' | 'back' | 'plays'; who: string };

/** What is worth a word, of all that changed about the others. A fall is said before an arrival, and one thing at a time. */
export function newsOf(was: readonly Someone[], now: readonly Someone[]): News | null {
  const before = new Map(was.map((p) => [p.person.user_id, p]));
  const all: News[] = [];
  for (const p of now) {
    const old = before.get(p.person.user_id);
    before.delete(p.person.user_id);
    if (p.mine) continue;
    const say = (what: News['what']) => all.push({ what, who: p.person.user_id });
    if (!old) say('came');
    else if (old.here && !p.here) say('fell');
    else if (!old.here && p.here) say('back');
    else if (old.seat === null && p.seat !== null) say('plays');
  }
  for (const p of before.values()) if (!p.mine) all.push({ what: 'left', who: p.person.user_id });
  const weight: Record<News['what'], number> = { fell: 0, left: 1, back: 2, plays: 3, came: 4 };
  return all.sort((a, b) => weight[a.what] - weight[b.what])[0] ?? null;
}

/** How many faces the strip has room for. The rest are a number. */
export const FACES = 3;
export function facesOf(people: readonly Someone[]): { faces: Someone[]; more: number } {
  // Somebody who watches has a face only where there is room beside whoever plays.
  return people.length <= FACES ? { faces: [...people], more: 0 } : { faces: people.slice(0, FACES - 1), more: people.length - FACES + 1 };
}

/** What a tap on the card of an open table does. */
export type CardDoor = 'in' | 'join' | 'watch' | 'ask' | 'asked' | 'testing' | 'no';

export function cardDoor(card: WebTableCard): CardDoor {
  switch (card.can) {
    case 'in':
      return 'in';
    case 'ask':
      return 'ask';
    case 'pending':
      return 'asked';
    case 'testing':
      return 'testing';
    case 'join':
      return seated(card) < card.web.seats ? 'join' : 'watch';
    default:
      return 'no';
  }
}

export const seated = (card: Pick<WebTableCard, 'people' | 'web'>): number => card.people.filter((p) => seatOf(card, p) !== null).length;

/**
 * The open table of a game in a chat, for whoever opens the game there: one that waits
 * for somebody before one that is full. `build`: of the version on the screen, when it is
 * one under test. Two versions do not play together.
 */
export function openTableOf(cards: readonly WebTableCard[] | null, game: string, build?: string): WebTableCard | undefined {
  const of = (cards ?? []).filter((t) => t.web.id === game && (build ? t.web.build === build : !t.web.channel) && !['no', 'testing'].includes(cardDoor(t)));
  return of.find((t) => t.can === 'in') ?? of.find((t) => cardDoor(t) === 'join') ?? of[0];
}
