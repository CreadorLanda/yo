/**
 * What the web games are called, in our own list. Apart from the list itself,
 * for those who only need a name and nothing of the network. Pure.
 */
const names = new Map<string, string>();

export function nameWebGames(games: readonly { id: string; name: string }[]): void {
  names.clear();
  for (const { id, name } of games) names.set(id, name);
}

export const webGameName = (id: string): string | undefined => names.get(id);
