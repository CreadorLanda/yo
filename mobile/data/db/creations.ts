import { getDB } from './index';

/**
 * What was installed from the gallery, what it may do in each chat, and a few
 * small notes. What a row means is in data/creations/installed.ts.
 */
export type ChatGrantRow = { id: string; chatId: string; permission: string; yes: boolean; at: number };

export async function listCreations(account: string): Promise<string[]> {
  const db = await getDB();
  const res = await db.execute('SELECT json FROM creations WHERE account = ?', [account]);
  return ((res.rows ?? []) as { json: string }[]).map((r) => r.json);
}

export async function saveCreation(account: string, id: string, json: string): Promise<void> {
  const db = await getDB();
  await db.execute(
    `INSERT INTO creations (account, id, json) VALUES (?, ?, ?)
     ON CONFLICT(account, id) DO UPDATE SET json = excluded.json`,
    [account, id, json],
  );
}

/** With everything it was allowed. */
export async function dropCreation(account: string, id: string): Promise<void> {
  const db = await getDB();
  await db.transaction(async (tx) => {
    await tx.execute('DELETE FROM creations WHERE account = ? AND id = ?', [account, id]);
    await tx.execute('DELETE FROM creation_chats WHERE account = ? AND id = ?', [account, id]);
  });
}

export async function listChatGrants(account: string): Promise<ChatGrantRow[]> {
  const db = await getDB();
  const res = await db.execute('SELECT id, chat_id, permission, yes, at FROM creation_chats WHERE account = ?', [account]);
  const rows = (res.rows ?? []) as { id: string; chat_id: string; permission: string; yes: number; at: number }[];
  return rows.map((r) => ({ id: r.id, chatId: r.chat_id, permission: r.permission, yes: r.yes === 1, at: r.at }));
}

export async function saveChatGrant(account: string, g: ChatGrantRow): Promise<void> {
  const db = await getDB();
  await db.execute(
    `INSERT INTO creation_chats (account, id, chat_id, permission, yes, at) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(account, id, chat_id, permission) DO UPDATE SET yes = excluded.yes, at = excluded.at`,
    [account, g.id, g.chatId, g.permission, g.yes ? 1 : 0, g.at],
  );
}

export async function dropChatGrant(account: string, id: string, chatId: string, permission: string): Promise<void> {
  const db = await getDB();
  await db.execute('DELETE FROM creation_chats WHERE account = ? AND id = ? AND chat_id = ? AND permission = ?', [account, id, chatId, permission]);
}

export async function listNotes(): Promise<Record<string, string>> {
  const db = await getDB();
  const res = await db.execute('SELECT key, value FROM creation_notes');
  return Object.fromEntries(((res.rows ?? []) as { key: string; value: string }[]).map((r) => [r.key, r.value]));
}

export async function saveNote(key: string, value: string | null): Promise<void> {
  const db = await getDB();
  if (value === null) await db.execute('DELETE FROM creation_notes WHERE key = ?', [key]);
  else await db.execute('INSERT INTO creation_notes (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [key, value]);
}

/** Of every account, but for the notes named, which are the phone's own. */
export async function wipeCreations(keep: readonly string[]): Promise<void> {
  const db = await getDB();
  await db.transaction(async (tx) => {
    await tx.execute('DELETE FROM creations');
    await tx.execute('DELETE FROM creation_chats');
    await tx.execute(`DELETE FROM creation_notes WHERE key NOT IN (${keep.map(() => '?').join(', ') || "''"})`, [...keep]);
  });
}
