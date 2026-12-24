import type { PlayPerson } from '@/data/api/play';

/**
 * Who has been at a table since the app opened. A table only lists who is at
 * it now, and a game still speaks of whoever left: the Burro may be the first
 * to go home.
 */
const known = new Map<string, PlayPerson>();

export function rememberPeople(people: readonly PlayPerson[]): void {
  for (const p of people) known.set(p.user_id, p);
}

/** Someone of this table, here or gone. With no name when this phone never saw them. */
export function whoIs(id: string, people: readonly PlayPerson[]): PlayPerson {
  return people.find((p) => p.user_id === id) ?? known.get(id) ?? ({ user_id: id, name: '', username: '', avatar: '', seat: -1 } as PlayPerson);
}
