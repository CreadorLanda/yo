import type { SharedRow } from './mods';

/** The same as `mods.ts` for a browser, which has no database. */
const PREFIX = 'mods:';
const read = <T>(key: string, other: T): T => JSON.parse(localStorage.getItem(PREFIX + key) ?? 'null') ?? other;
const write = (key: string, value: unknown) => localStorage.setItem(PREFIX + key, JSON.stringify(value));

export const listKept = async (account: string, id: string): Promise<Record<string, string>> => read(`kept:${account}:${id}`, {});

export async function saveKept(account: string, id: string, key: string, json: string | null): Promise<void> {
  const { [key]: _was, ...rest } = await listKept(account, id);
  write(`kept:${account}:${id}`, json === null ? rest : { ...rest, [key]: json });
}

export const dropKept = async (account: string, id: string): Promise<void> => localStorage.removeItem(`${PREFIX}kept:${account}:${id}`);

type Log = { rows: SharedRow[]; mark: string | null };
export const listShared = async (account: string, chatId: string): Promise<Log> => read(`shared:${account}:${chatId}`, { rows: [], mark: null });

export async function saveShared(account: string, chatId: string, rows: readonly SharedRow[], from: number, mark: string): Promise<void> {
  const all = new Map((await listShared(account, chatId)).rows.map((r) => [r.seq, r]));
  for (const r of rows) all.set(r.seq, r);
  write(`shared:${account}:${chatId}`, { rows: [...all.values()].filter((r) => r.seq >= from).sort((a, b) => a.seq - b.seq), mark });
}

export const readState = async (account: string, chatId: string, id: string): Promise<{ upto: number; json: string } | null> => read(`state:${account}:${chatId}:${id}`, null);

export async function saveState(account: string, chatId: string, id: string, state: { upto: number; json: string } | null): Promise<void> {
  const key = `state:${account}:${chatId}:${id}`;
  if (state) write(key, state);
  else localStorage.removeItem(PREFIX + key);
}

export async function dropMod(account: string, id: string): Promise<void> {
  await dropKept(account, id);
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(`${PREFIX}state:${account}:`) && key.endsWith(`:${id}`)) localStorage.removeItem(key);
    else if (key.startsWith(`${PREFIX}shared:${account}:`) && read<Log>(key.slice(PREFIX.length), { rows: [], mark: null }).rows.some((r) => r.id === id)) localStorage.removeItem(key);
  }
}

export async function wipeMods(): Promise<void> {
  for (const key of Object.keys(localStorage)) if (key.startsWith(PREFIX)) localStorage.removeItem(key);
}
