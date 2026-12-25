import type { Item } from '@/data/creations/model';

/**
 * The list a creation was opened from, so that its page can pass to the next one
 * and go back into the right tile. Too much for an address, and gone with the
 * app: a page opened from a link has nothing on either side.
 */
export type Among = { place: string; items: readonly Item[] };

let among: Among | null = null;

export function openAmong(list: Among): void {
  among = list;
}

export const openedAmong = (place: string | undefined, id: string): Among =>
  place && among?.place === place && among.items.some((it) => it.id === id) ? among : { place: place ?? '', items: [] };

/** What a tile calls its picture, for a page to find its way back to it. */
export const tileOf = (place: string, id: string): string => `creation:${place}:${id}`;
