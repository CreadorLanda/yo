// Only for games/bench: the keys in the browser's storage, in the place of the
// encrypted database of a phone (mobile/data/db/secrets.ts).
const PLACE = 'bench:secret:';
export const getSecret = async (key: string): Promise<string | null> => localStorage.getItem(PLACE + key);
export const setSecret = async (key: string, value: string): Promise<void> => localStorage.setItem(PLACE + key, value);
export const deleteSecret = async (key: string): Promise<void> => localStorage.removeItem(PLACE + key);
