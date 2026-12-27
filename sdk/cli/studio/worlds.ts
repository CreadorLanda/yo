import type { Round } from '../src/studio/protocol.ts';
import { ask } from './host.ts';
import { phones } from './phones/all.ts';

/**
 * Between whoever makes a world and the phones on the table: a phone that is open takes what changed in the file of its world
 * and goes on, and nobody loses their place. What the editor does here gets to them before it gets to the disk.
 */
const told = new Map<string, string>();
/** The text of each world as it was last said, for a phone that opens now. */
export const worldsNow = (): Iterable<[file: string, text: string]> => told;

export function tellWorld(file: string, text: string): void {
  if (told.get(file) === text) return;
  told.set(file, text);
  for (const p of phones.get().list) p.world(file, text);
}
/** Whether all that changed from one package to the next is in its worlds. */
export const onlyWorlds = (was: Round | null, is: Round | null): boolean => !!was?.worlds && !!is?.worlds && was.worlds.rest === is.worlds.rest && was.entry === is.entry;
/** What is in the worlds of this package is told to whoever plays in the one before. */
export async function tellRound(round: Round): Promise<void> {
  for (const file of round.worlds?.files ?? []) {
    const got = await ask<{ text?: string }>('world', { file }).catch(() => null);
    if (typeof got?.text === 'string') tellWorld(file, got.text);
  }
}
