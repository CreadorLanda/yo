import type { FileInfo, ImportMeta, ImportRow, RowKind } from '@/data/whatsapp/pack';

import { getDB } from './index';

/**
 * Conversations brought from WhatsApp, in the encrypted file (#771).
 * `.web.ts` keeps them in memory: a browser has no such file.
 */

/**
 * - `sending`: the sealed copy is on its way to the server.
 * - `done`: everything is there.
 * - `here`: only on this phone, because the server keeps no copies.
 */
export type ImportState = 'sending' | 'done' | 'here';

export type StoredImport = {
  id: string;
  meta: ImportMeta;
  state: ImportState;
  nextPart: number;
  sentSeq: number;
  createdAt: string;
};

/** waiting to be read, kept on the server, here only, or unreadable. */
export type FileState = 'waiting' | 'kept' | 'here' | 'gone';
export type StoredFile = { name: string; state: FileState; info: FileInfo | null; told: boolean };

/** A row as the thread shows it: with its file, when it has one. */
export type ImportedRow = ImportRow & { importId: string; fileState?: FileState; info?: FileInfo };

/** Where a page starts: everything before this row. */
export type Cursor = { at: number; importId: string; seq: number };

/** What the chat's search narrows by. */
export type ImportSearch = { text: string; kinds?: RowKind[]; links?: boolean };

const ROWS_AT_ONCE = 80;

function toImport(r: Record<string, unknown>): StoredImport {
  return {
    id: String(r.id),
    meta: JSON.parse(String(r.meta)) as ImportMeta,
    state: String(r.state) as ImportState,
    nextPart: Number(r.next_part),
    sentSeq: Number(r.sent_seq),
    createdAt: String(r.created_at),
  };
}

export async function listImports(): Promise<StoredImport[]> {
  const db = await getDB();
  const res = await db.execute('SELECT * FROM chat_imports ORDER BY created_at, id');
  return (res.rows ?? []).map(toImport);
}

/** Store a conversation whole, or not at all. */
export async function saveImport(imp: StoredImport, rows: ImportRow[], files: StoredFile[]): Promise<void> {
  const db = await getDB();
  await db.transaction(async (tx) => {
    await tx.execute('DELETE FROM imported_messages WHERE import_id = ?', [imp.id]);
    await tx.execute('DELETE FROM imported_files WHERE import_id = ?', [imp.id]);
    await tx.execute(
      `INSERT OR REPLACE INTO chat_imports (id, chat_id, meta, state, next_part, sent_seq, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [imp.id, imp.meta.chatId, JSON.stringify(imp.meta), imp.state, imp.nextPart, imp.sentSeq, imp.createdAt],
    );
    for (let i = 0; i < rows.length; i += ROWS_AT_ONCE) {
      const some = rows.slice(i, i + ROWS_AT_ONCE);
      await tx.execute(
        `INSERT INTO imported_messages (import_id, seq, at, sender, kind, body, file, edited)
         VALUES ${some.map(() => '(?, ?, ?, ?, ?, ?, ?, ?)').join(', ')}`,
        some.flatMap((r) => [imp.id, r.seq, r.at, r.sender, r.kind, r.text, r.file ?? null, r.edited ? 1 : 0]),
      );
    }
    for (let i = 0; i < files.length; i += ROWS_AT_ONCE) {
      const some = files.slice(i, i + ROWS_AT_ONCE);
      await tx.execute(
        `INSERT OR REPLACE INTO imported_files (import_id, name, state, info, told)
         VALUES ${some.map(() => '(?, ?, ?, ?, ?)').join(', ')}`,
        some.flatMap((f) => [imp.id, f.name, f.state, f.info ? JSON.stringify(f.info) : null, f.told ? 1 : 0]),
      );
    }
  });
}

export async function updateImport(
  id: string,
  patch: Partial<Pick<StoredImport, 'meta' | 'state' | 'nextPart' | 'sentSeq'>>,
): Promise<void> {
  const db = await getDB();
  const set: string[] = [];
  const args: (string | number | null)[] = [];
  if (patch.meta) {
    set.push('meta = ?', 'chat_id = ?');
    args.push(JSON.stringify(patch.meta), patch.meta.chatId);
  }
  if (patch.state) {
    set.push('state = ?');
    args.push(patch.state);
  }
  if (patch.nextPart !== undefined) {
    set.push('next_part = ?');
    args.push(patch.nextPart);
  }
  if (patch.sentSeq !== undefined) {
    set.push('sent_seq = ?');
    args.push(patch.sentSeq);
  }
  if (!set.length) return;
  await db.execute(`UPDATE chat_imports SET ${set.join(', ')} WHERE id = ?`, [...args, id]);
}

export async function removeImport(id: string): Promise<void> {
  const db = await getDB();
  await db.transaction(async (tx) => {
    await tx.execute('DELETE FROM imported_messages WHERE import_id = ?', [id]);
    await tx.execute('DELETE FROM imported_files WHERE import_id = ?', [id]);
    await tx.execute('DELETE FROM chat_imports WHERE id = ?', [id]);
  });
}

function toRow(r: Record<string, unknown>): ImportedRow {
  return {
    importId: String(r.import_id),
    seq: Number(r.seq),
    at: Number(r.at),
    sender: Number(r.sender),
    kind: String(r.kind) as RowKind,
    text: String(r.body ?? ''),
    ...(r.file ? { file: String(r.file) } : {}),
    ...(Number(r.edited) ? { edited: true } : {}),
    ...(r.file_state ? { fileState: String(r.file_state) as FileState } : {}),
    ...(r.info ? { info: JSON.parse(String(r.info)) as FileInfo } : {}),
  };
}

const SELECT = `
  SELECT m.*, f.state AS file_state, f.info
    FROM imported_messages m
    LEFT JOIN imported_files f ON f.import_id = m.import_id AND f.name = m.file`;

const marks = (n: number) => Array(n).fill('?').join(', ');

/** A page going back in time, newest first. */
export async function importedBefore(ids: string[], before: Cursor | null, limit: number): Promise<ImportedRow[]> {
  if (!ids.length) return [];
  const db = await getDB();
  const res = await db.execute(
    `${SELECT}
      WHERE m.import_id IN (${marks(ids.length)})
        ${before ? 'AND (m.at, m.import_id, m.seq) < (?, ?, ?)' : ''}
      ORDER BY m.at DESC, m.import_id DESC, m.seq DESC
      LIMIT ?`,
    [...ids, ...(before ? [before.at, before.importId, before.seq] : []), limit],
  );
  return (res.rows ?? []).map(toRow);
}

/** What a search in the chat finds, newest first. */
export async function searchImported(ids: string[], q: ImportSearch, limit: number): Promise<ImportedRow[]> {
  if (!ids.length) return [];
  const db = await getDB();
  const where = [`m.import_id IN (${marks(ids.length)})`, `m.kind NOT IN ('system', 'deleted')`];
  const args: (string | number)[] = [...ids];
  const text = q.text.trim();
  if (text) {
    // LIKE only ignores the case of plain letters: ask for the other two
    // ways of writing the rest ("Água", "ÁGUA").
    const like = (s: string) => `%${s.replace(/[\\%_]/g, '\\$&')}%`;
    where.push(`(m.body LIKE ? ESCAPE '\\' OR m.body LIKE ? ESCAPE '\\' OR m.body LIKE ? ESCAPE '\\' OR m.file LIKE ? ESCAPE '\\')`);
    args.push(like(text), like(text.toLowerCase()), like(text.toUpperCase()), like(text));
  }
  if (q.kinds) {
    where.push(`m.kind IN (${marks(q.kinds.length)})`, 'm.file IS NOT NULL');
    args.push(...q.kinds);
  }
  if (q.links) where.push(`(m.body LIKE '%http://%' OR m.body LIKE '%https://%' OR m.body LIKE '%www.%')`);
  const res = await db.execute(
    `${SELECT} WHERE ${where.join(' AND ')} ORDER BY m.at DESC, m.import_id DESC, m.seq DESC LIMIT ?`,
    [...args, limit],
  );
  return (res.rows ?? []).map(toRow);
}

/** Rows in order, for sealing the next part. */
export async function rowsAfter(id: string, seq: number, limit: number): Promise<ImportRow[]> {
  const db = await getDB();
  const res = await db.execute(
    'SELECT * FROM imported_messages WHERE import_id = ? AND seq > ? ORDER BY seq LIMIT ?',
    [id, seq, limit],
  );
  return (res.rows ?? []).map((r) => {
    const { importId: _, ...row } = toRow(r as Record<string, unknown>);
    return row;
  });
}

export async function filesOf(id: string): Promise<StoredFile[]> {
  const db = await getDB();
  const res = await db.execute('SELECT * FROM imported_files WHERE import_id = ? ORDER BY name', [id]);
  return (res.rows ?? []).map((r) => {
    const x = r as Record<string, unknown>;
    return {
      name: String(x.name),
      state: String(x.state) as FileState,
      info: x.info ? (JSON.parse(String(x.info)) as FileInfo) : null,
      told: Number(x.told) === 1,
    };
  });
}

export async function setFile(id: string, name: string, state: FileState, info: FileInfo | null): Promise<void> {
  const db = await getDB();
  await db.execute('UPDATE imported_files SET state = ?, info = ? WHERE import_id = ? AND name = ?', [
    state,
    info ? JSON.stringify(info) : null,
    id,
    name,
  ]);
}

/** The copy says where these are, up to and including `nextPart - 1`. */
export async function filesTold(id: string, names: string[], nextPart: number): Promise<void> {
  const db = await getDB();
  await db.transaction(async (tx) => {
    for (const name of names) {
      await tx.execute('UPDATE imported_files SET told = 1 WHERE import_id = ? AND name = ?', [id, name]);
    }
    await tx.execute('UPDATE chat_imports SET next_part = ? WHERE id = ?', [nextPart, id]);
  });
}
