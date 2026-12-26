import { listNotes, saveNote, wipeCreations } from '@/data/db/creations';

/**
 * Small things that have to be known at once and there the next time the app
 * opens. They are read together when it starts. A phone whose database does not
 * open goes on with them in memory.
 */
const notes = new Map<string, string>();
let loading: Promise<void> | null = null;

/** The list of what is off belongs to the phone: with a new account it still only goes forward, until the app is closed. The database goes with the account, and the newest list is the first thing that is asked for. */
export const OFF_NOTE = 'off';

export function loadNotes(): Promise<void> {
  loading ??= listNotes().then(
    (kept) => {
      for (const [key, value] of Object.entries(kept)) if (!notes.has(key)) notes.set(key, value);
    },
    () => {},
  );
  return loading;
}

export function readNote(key: string): unknown {
  const text = notes.get(key);
  if (text === undefined) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Written at once for whoever reads, and on the disk when what it answers with is done. */
export function writeNote(key: string, value: unknown): Promise<void> {
  const text = value === null || value === undefined ? null : JSON.stringify(value);
  if (text === null) notes.delete(key);
  else notes.set(key, text);
  return saveNote(key, text).catch(() => {});
}

/** Sign-out: all of it goes, and what was installed with it. */
export async function wipeNotes(): Promise<void> {
  for (const key of [...notes.keys()]) if (key !== OFF_NOTE) notes.delete(key);
  await wipeCreations([OFF_NOTE]).catch(() => {});
}
