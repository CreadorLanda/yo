/**
 * What the web games are called, in our own list. Apart from the list itself,
 * for those who only need a name and nothing of the network. Pure.
 */
const names = new Map<string, string>();
/** The games of creators that are on this phone, by the names that were sealed. */
let made = new Map<string, string>();

export function nameWebGames(games: readonly { id: string; name: string }[]): void {
  names.clear();
  for (const { id, name } of games) names.set(id, name);
}

export function nameCreatorGames(games: readonly { id: string; name: string }[]): void {
  made = new Map(games.map(({ id, name }) => [id, name]));
}

/** By its own id, without the `web:` that a table has before it. */
export const webGameName = (id: string): string | undefined => names.get(id) ?? made.get(id);
