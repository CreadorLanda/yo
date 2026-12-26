import type { ChatGrantRow } from './creations';

/** The same as `creations.ts` for a browser, which has no database: each thing under a name of its own. */
const PREFIX = 'creations:';
const names = {
  creation: (account: string, id: string) => `${PREFIX}is:${account}:${id}`,
  grant: (account: string, g: Pick<ChatGrantRow, 'id' | 'chatId' | 'permission'>) => `${PREFIX}may:${account}:${g.id}:${g.chatId}:${g.permission}`,
  note: (key: string) => `${PREFIX}note:${key}`,
};

const startingWith = (start: string) => Object.keys(localStorage).filter((key) => key.startsWith(start));

export async function listCreations(account: string): Promise<string[]> {
  return startingWith(names.creation(account, '')).flatMap((key) => localStorage.getItem(key) ?? []);
}

export async function saveCreation(account: string, id: string, json: string): Promise<void> {
  localStorage.setItem(names.creation(account, id), json);
}

export async function dropCreation(account: string, id: string): Promise<void> {
  localStorage.removeItem(names.creation(account, id));
  for (const key of startingWith(`${PREFIX}may:${account}:${id}:`)) localStorage.removeItem(key);
}

export async function listChatGrants(account: string): Promise<ChatGrantRow[]> {
  return startingWith(`${PREFIX}may:${account}:`).flatMap((key) => {
    const row = JSON.parse(localStorage.getItem(key) ?? 'null') as ChatGrantRow | null;
    return row ?? [];
  });
}

export async function saveChatGrant(account: string, g: ChatGrantRow): Promise<void> {
  localStorage.setItem(names.grant(account, g), JSON.stringify(g));
}

export async function dropChatGrant(account: string, id: string, chatId: string, permission: string): Promise<void> {
  localStorage.removeItem(names.grant(account, { id, chatId, permission }));
}

export async function listNotes(): Promise<Record<string, string>> {
  const start = names.note('');
  return Object.fromEntries(startingWith(start).map((key) => [key.slice(start.length), localStorage.getItem(key) ?? '']));
}

export async function saveNote(key: string, value: string | null): Promise<void> {
  if (value === null) localStorage.removeItem(names.note(key));
  else localStorage.setItem(names.note(key), value);
}

export async function wipeCreations(keep: readonly string[]): Promise<void> {
  for (const key of startingWith(PREFIX)) if (!keep.some((k) => key === names.note(k))) localStorage.removeItem(key);
}
