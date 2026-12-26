import { getDB } from './index';

/** What mods keep, and what chats share through them. What a row means is in data/mods. */
export type SharedRow = { seq: number; id: string; json: string };

export async function listKept(account: string, id: string): Promise<Record<string, string>> {
  const db = await getDB();
  const res = await db.execute('SELECT key, json FROM mod_kept WHERE account = ? AND id = ?', [account, id]);
  return Object.fromEntries(((res.rows ?? []) as { key: string; json: string }[]).map((r) => [r.key, r.json]));
}

export async function saveKept(account: string, id: string, key: string, json: string | null): Promise<void> {
  const db = await getDB();
  if (json === null) await db.execute('DELETE FROM mod_kept WHERE account = ? AND id = ? AND key = ?', [account, id, key]);
  else await db.execute('INSERT INTO mod_kept (account, id, key, json) VALUES (?, ?, ?, ?) ON CONFLICT(account, id, key) DO UPDATE SET json = excluded.json', [account, id, key, json]);
}

export async function dropKept(account: string, id: string): Promise<void> {
  const db = await getDB();
  await db.execute('DELETE FROM mod_kept WHERE account = ? AND id = ?', [account, id]);
}

export async function listShared(account: string, chatId: string): Promise<SharedRow[]> {
  const db = await getDB();
  const res = await db.execute('SELECT seq, id, json FROM mod_shared WHERE account = ? AND chat_id = ? ORDER BY seq', [account, chatId]);
  return (res.rows ?? []) as SharedRow[];
}

/** `most` and `letters`: only so many are kept for a chat, and with so much in them, as on the server. */
export async function saveShared(account: string, chatId: string, rows: readonly SharedRow[], most: number, letters: number): Promise<void> {
  if (!rows.length) return;
  const db = await getDB();
  await db.transaction(async (tx) => {
    for (const r of rows)
      await tx.execute(
        'INSERT INTO mod_shared (account, chat_id, seq, id, json) VALUES (?, ?, ?, ?, ?) ON CONFLICT(account, chat_id, seq) DO UPDATE SET id = excluded.id, json = excluded.json',
        [account, chatId, r.seq, r.id, r.json],
      );
    await tx.execute(
      'DELETE FROM mod_shared WHERE account = ? AND chat_id = ? AND seq <= (SELECT seq FROM mod_shared WHERE account = ? AND chat_id = ? ORDER BY seq DESC LIMIT 1 OFFSET ?)',
      [account, chatId, account, chatId, most],
    );
    await tx.execute(
      `DELETE FROM mod_shared WHERE account = ? AND chat_id = ? AND seq <= (
         SELECT MAX(seq) FROM (SELECT seq, SUM(LENGTH(json)) OVER (ORDER BY seq DESC) AS much FROM mod_shared WHERE account = ? AND chat_id = ?) WHERE much > ?)`,
      [account, chatId, account, chatId, letters],
    );
  });
}

export async function readState(account: string, chatId: string, id: string): Promise<{ upto: number; json: string } | null> {
  const db = await getDB();
  const res = await db.execute('SELECT upto, json FROM mod_states WHERE account = ? AND chat_id = ? AND id = ?', [account, chatId, id]);
  return ((res.rows ?? []) as { upto: number; json: string }[])[0] ?? null;
}

/** Null: there is none any more. */
export async function saveState(account: string, chatId: string, id: string, state: { upto: number; json: string } | null): Promise<void> {
  const db = await getDB();
  if (!state) await db.execute('DELETE FROM mod_states WHERE account = ? AND chat_id = ? AND id = ?', [account, chatId, id]);
  else
    await db.execute(
      `INSERT INTO mod_states (account, chat_id, id, upto, json) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(account, chat_id, id) DO UPDATE SET upto = excluded.upto, json = excluded.json`,
      [account, chatId, id, state.upto, state.json],
    );
}

/**
 * It was taken away: nothing of it stays. Of the chats where it shared something, what the others shared goes too: with
 * some missing in the middle nobody would know that they are, and the server still has them.
 */
export async function dropMod(account: string, id: string): Promise<void> {
  const db = await getDB();
  await db.transaction(async (tx) => {
    await tx.execute('DELETE FROM mod_shared WHERE account = ? AND chat_id IN (SELECT DISTINCT chat_id FROM mod_shared WHERE account = ? AND id = ?)', [account, account, id]);
    for (const table of ['mod_kept', 'mod_states']) await tx.execute(`DELETE FROM ${table} WHERE account = ? AND id = ?`, [account, id]);
  });
}

/** Sign-out. */
export async function wipeMods(): Promise<void> {
  const db = await getDB();
  await db.transaction(async (tx) => {
    for (const table of ['mod_kept', 'mod_shared', 'mod_states']) await tx.execute(`DELETE FROM ${table}`);
  });
}
