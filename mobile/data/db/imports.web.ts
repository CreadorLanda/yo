import type { FileInfo, ImportRow } from '@/data/whatsapp/pack';

import type { Cursor, FileState, ImportedRow, ImportSearch, StoredFile, StoredImport } from './imports';

export type { Cursor, FileState, ImportedRow, ImportSearch, ImportState, StoredFile, StoredImport } from './imports';

/**
 * A browser has no encrypted file: imported conversations stay in memory while
 * the page is open, and come back from the sealed copy on the server.
 */
type Held = { imp: StoredImport; rows: ImportRow[]; files: Map<string, StoredFile> };
const held = new Map<string, Held>();

export async function listImports(): Promise<StoredImport[]> {
  return [...held.values()]
    .map((h) => ({ ...h.imp }))
    .sort((a, b) => (a.createdAt + a.id < b.createdAt + b.id ? -1 : 1));
}

export async function saveImport(imp: StoredImport, rows: ImportRow[], files: StoredFile[]): Promise<void> {
  held.set(imp.id, { imp: { ...imp }, rows: [...rows], files: new Map(files.map((f) => [f.name, { ...f }])) });
}

export async function updateImport(
  id: string,
  patch: Partial<Pick<StoredImport, 'meta' | 'state' | 'nextPart' | 'sentSeq'>>,
): Promise<void> {
  const h = held.get(id);
  if (h) h.imp = { ...h.imp, ...patch };
}

export async function removeImport(id: string): Promise<void> {
  held.delete(id);
}

const shown = (importId: string, h: Held, r: ImportRow): ImportedRow => {
  const f = r.file ? h.files.get(r.file) : undefined;
  return { ...r, importId, ...(f ? { fileState: f.state } : {}), ...(f?.info ? { info: f.info } : {}) };
};

const compare = (a: Cursor, b: Cursor) =>
  a.at - b.at || (a.importId < b.importId ? -1 : a.importId > b.importId ? 1 : a.seq - b.seq);

function all(ids: string[]): ImportedRow[] {
  return ids.flatMap((id) => {
    const h = held.get(id);
    return h ? h.rows.map((r) => shown(id, h, r)) : [];
  });
}

export async function importedBefore(ids: string[], before: Cursor | null, limit: number): Promise<ImportedRow[]> {
  return all(ids)
    .filter((r) => !before || compare(r, before) < 0)
    .sort((a, b) => compare(b, a))
    .slice(0, limit);
}

export async function searchImported(ids: string[], q: ImportSearch, limit: number): Promise<ImportedRow[]> {
  const text = q.text.trim().toLowerCase();
  return all(ids)
    .filter((r) => r.kind !== 'system' && r.kind !== 'deleted')
    .filter((r) => !text || `${r.text} ${r.file ?? ''}`.toLowerCase().includes(text))
    .filter((r) => !q.kinds || (!!r.file && q.kinds.includes(r.kind)))
    .filter((r) => !q.links || /https?:\/\/|www\./i.test(r.text))
    .sort((a, b) => compare(b, a))
    .slice(0, limit);
}

export async function rowsAfter(id: string, seq: number, limit: number): Promise<ImportRow[]> {
  return (held.get(id)?.rows ?? []).filter((r) => r.seq > seq).slice(0, limit);
}

export async function filesOf(id: string): Promise<StoredFile[]> {
  return [...(held.get(id)?.files.values() ?? [])].map((f) => ({ ...f }));
}

export async function setFile(id: string, name: string, state: FileState, info: FileInfo | null): Promise<void> {
  const f = held.get(id)?.files.get(name);
  if (f) Object.assign(f, { state, info });
}

export async function filesTold(id: string, names: string[], nextPart: number): Promise<void> {
  const h = held.get(id);
  if (!h) return;
  for (const name of names) {
    const f = h.files.get(name);
    if (f) f.told = true;
  }
  h.imp = { ...h.imp, nextPart };
}
