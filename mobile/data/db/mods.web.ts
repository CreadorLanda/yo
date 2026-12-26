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

export const listShared = async (account: string, chatId: string): Promise<SharedRow[]> => read(`shared:${account}:${chatId}`, []);

export async function saveShared(account: string, chatId: string, rows: readonly SharedRow[], most: number, letters: number): Promise<void> {
  const all = new Map((await listShared(account, chatId)).map((r) => [r.seq, r]));
  for (const r of rows) all.set(r.seq, r);
  let much = 0;
  write(`shared:${account}:${chatId}`, [...all.values()].sort((a, b) => b.seq - a.seq).slice(0, most).filter((r) => (much += r.json.length) <= letters).reverse());
}

export const readState = async (account: string, chatId: string, id: string): Promise<{ upto: number; json: string } | null> => read(`state:${account}:${chatId}:${id}`, null);

export async function saveState(account: string, chatId: string, id: string, upto: number, json: string): Promise<void> {
  const was = await readState(account, chatId, id);
  if (!was || upto > was.upto) write(`state:${account}:${chatId}:${id}`, { upto, json });
}

export async function dropMod(account: string, id: string): Promise<void> {
  await dropKept(account, id);
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(`${PREFIX}state:${account}:`) && key.endsWith(`:${id}`)) localStorage.removeItem(key);
    else if (key.startsWith(`${PREFIX}shared:${account}:`)) {
      const name = key.slice(PREFIX.length);
      write(name, read<SharedRow[]>(name, []).filter((r) => r.id !== id));
    }
  }
}

export async function wipeMods(): Promise<void> {
  for (const key of Object.keys(localStorage)) if (key.startsWith(PREFIX)) localStorage.removeItem(key);
}
