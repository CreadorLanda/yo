import { getDB } from './index';

/** What was published here and is not known to have arrived (#815). */
export type OnItsWayRow = { id: string; kind: string; json: string; at: string };

export async function putOnItsWay(account: string, row: OnItsWayRow): Promise<void> {
  const db = await getDB();
  await db.execute('INSERT OR REPLACE INTO on_its_way (id, account, kind, json, created_at) VALUES (?, ?, ?, ?, ?)', [row.id, account, row.kind, row.json, row.at]);
}

export async function dropOnItsWay(id: string): Promise<void> {
  const db = await getDB();
  await db.execute('DELETE FROM on_its_way WHERE id = ?', [id]);
}

/** Oldest first. */
export async function listOnItsWay(account: string): Promise<OnItsWayRow[]> {
  const db = await getDB();
  const res = await db.execute('SELECT id, kind, json, created_at AS at FROM on_its_way WHERE account = ? ORDER BY created_at', [account]);
  return (res.rows ?? []) as unknown as OnItsWayRow[];
}
