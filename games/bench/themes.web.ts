// Only for games/bench: the theme a person picked, in the browser's storage, in
// the place of the database of a phone (mobile/data/db/themes.ts).
const PLACE = 'bench:theme';
export type StoredPack = { id: string; json: string; createdAt: string };
export const listStoredPacks = async (): Promise<StoredPack[]> => [];
export const saveStoredPack = async (): Promise<void> => {};
export const deleteStoredPack = async (): Promise<void> => {};
export const readThemePrefs = async (): Promise<Record<string, string>> => JSON.parse(localStorage.getItem(PLACE) ?? '{}');
export const writeThemePrefs = async (prefs: Record<string, string>): Promise<void> => localStorage.setItem(PLACE, JSON.stringify(prefs));
