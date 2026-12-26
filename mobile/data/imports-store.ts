import * as Crypto from 'expo-crypto';
import nacl from 'tweetnacl';
import { useSyncExternalStore } from 'react';

import { ApiError } from '@/data/api/client';
import {
  claimServerFiles,
  deleteServerImport,
  getServerPart,
  listServerImports,
  putServerImport,
  putServerPart,
  type ImportDTO,
} from '@/data/api/imports';
import { deleteMedia } from '@/data/api/media';
import { deleteMessage, listImportRequests, sendMessage } from '@/data/api/messages';
import { getCurrentUser } from '@/data/auth-store';
import { displayChatName } from '@/data/chat-identity';
import { getCachedChat } from '@/data/chat-store';
import { encryptMediaBytes, generateMediaKey } from '@/data/crypto/media-crypto';
import { b64urlToBytes, bytesToB64url } from '@/data/crypto/encoding';
import {
  filesOf,
  filesTold,
  importedBefore,
  listImports,
  removeImport,
  rowsAfter,
  saveImport,
  setFile,
  updateImport,
  type StoredFile,
  type StoredImport,
} from '@/data/db/imports';
import { getGroupLocal, isGroupAdmin, refreshGroup } from '@/data/group-store';
import { addImportKeys, dropImportKey, forgetImportKeys, loadImportKeys } from '@/data/import-keys';
import { backupOnThisPhone, uploadBackup } from '@/data/key-backup-store';
import { encryptForChat } from '@/data/outbox';
import { onRealtimeOpen } from '@/data/realtime-keeper';
import { showToast } from '@/data/toast-store';
import { buildAsk, settle, type AskRecord, type ImportAsk } from '@/data/whatsapp/ask';
import {
  dropFiles,
  dropSource,
  keepSource,
  openKept,
  rememberOpened,
  saveHere,
  uploadSealed,
  type Picked,
} from '@/data/whatsapp/files';
import { measure } from '@/data/whatsapp/measure';
import {
  openMeta,
  openPart,
  ROWS_PER_PART,
  sealMeta,
  sealPart,
  sealRows,
  type FileInfo,
  type ImportMeta,
  type ImportPerson,
  type ImportRow,
} from '@/data/whatsapp/pack';
import { kindOfFile, mimeOfFile, type ParsedChat } from '@/data/whatsapp/parse';
import { MAX_FILE, type ExportSource } from '@/data/whatsapp/source';
import { t } from '@/i18n';

/**
 * Conversations brought from WhatsApp (#771).
 *
 * An import is on this phone as soon as it is read. A sealed copy then goes to
 * the server a part at a time, text first and photos after, and picks up where
 * it stopped whenever the app is open with a connection. On another phone the
 * copy comes back once the PIN key backup gives this account its keys.
 */

export type ImportProgress = { phase: 'text' | 'files'; done: number; total: number };

export type ImportsState = {
  ready: boolean;
  list: StoredImport[];
  progress: Record<string, ImportProgress>;
  /** Files of an import that stayed on this phone: too big, or no room left. */
  onlyHere: Record<string, number>;
  /** Copies on the server this phone has no key for. */
  sealed: string[];
  /** Being brought back to this phone. */
  restoring: boolean;
  usedBytes: number;
  maxBytes: number | null;
};

const EMPTY: ImportsState = {
  ready: false,
  list: [],
  progress: {},
  onlyHere: {},
  sealed: [],
  restoring: false,
  usedBytes: 0,
  maxBytes: null,
};

let state = EMPTY;
/** Grows when what a thread shows of an import changed: a photo that arrived. */
let version = 0;
const listeners = new Set<() => void>();

function set(patch: Partial<ImportsState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function touched() {
  version++;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const importsState = () => state;
export const useImports = () => useSyncExternalStore(subscribe, importsState, importsState);
export const useImportsVersion = () => useSyncExternalStore(subscribe, () => version, () => version);

let loading: Promise<void> | null = null;

/** What this phone has. Cheap to ask again. */
export async function loadImports(): Promise<void> {
  if (state.ready) return;
  loading ??= refresh().finally(() => {
    loading = null;
  });
  await loading;
}

async function refresh(): Promise<void> {
  const list = await listImports().catch(() => []);
  const onlyHere: Record<string, number> = {};
  for (const imp of list) {
    const n = (await filesOf(imp.id).catch(() => [])).filter((f) => f.state === 'here').length;
    if (n) onlyHere[imp.id] = n;
  }
  set({ ready: true, list, onlyHere });
}

// ── Bringing one in ───────────────────────────────────────────────────────

export type Choice = {
  kind: 'direct' | 'group';
  title: string;
  chatId: string | null;
  /** In the order of `chat.people`. */
  people: ImportPerson[];
};

/** What is about to be brought, looked at before anything is stored or said. */
export type Plan = {
  choice: Choice;
  rows: ImportRow[];
  names: string[];
  /** What the other side is asked; null when there is nobody to ask. */
  ask: ImportAsk | null;
};

const rowKey = (at: number, name: string, r: Pick<ImportRow, 'kind' | 'text' | 'file'>) =>
  [at, name, r.kind, r.text, r.file ? 1 : 0].join('\u0001');

/** Turn what was read into rows, with people as places in a list. */
export function rowsOf(chat: ParsedChat): ImportRow[] {
  const place = new Map(chat.people.map((p, i) => [p.name, i]));
  return chat.messages.map((m, seq) => ({
    seq,
    at: m.at,
    sender: m.kind === 'system' || m.sender === null ? -1 : (place.get(m.sender) ?? -1),
    kind: m.kind === 'missing' ? (m.missing ?? 'media') : m.kind === 'file' ? kindOfFile(m.file!) : m.kind,
    text: m.text,
    ...(m.file ? { file: m.file } : {}),
    ...(m.edited ? { edited: true } : {}),
  }));
}

/** Where an import is, or where it goes once the answer is a yes. */
const placeOf = (meta: ImportMeta) => meta.chatId ?? meta.ask?.chatId ?? null;

/** The conversation again, with what was said since: only the new part is kept. */
export async function dropKnown(rows: ImportRow[], people: ImportPerson[], chatId: string | null, title: string): Promise<ImportRow[]> {
  const same = state.list.filter((i) => (chatId ? placeOf(i.meta) === chatId : !placeOf(i.meta) && i.meta.title === title));
  if (!same.length) return rows;
  const known = new Set<string>();
  for (const imp of same) {
    for (const r of await importedBefore([imp.id], null, imp.meta.count + 1)) {
      known.add(rowKey(r.at, imp.meta.people[r.sender]?.name ?? '', r));
    }
  }
  return rows
    .filter((r) => !known.has(rowKey(r.at, people[r.sender]?.name ?? '', r)))
    .map((r, seq) => ({ ...r, seq }));
}

export class NothingNew extends Error {
  constructor() {
    super('nothing_new');
  }
}

/** `alone`: nobody to ask. The chat is with oneself, or is a group one runs. */
export async function planImport(source: ExportSource, chat: ParsedChat, choice: Choice, alone: boolean): Promise<Plan> {
  await loadImports();
  const rows = await dropKnown(rowsOf(chat), choice.people, choice.chatId, choice.title);
  if (!rows.some((r) => r.kind !== 'system')) throw new NothingNew();
  const names = [...new Set(rows.map((r) => r.file).filter((f): f is string => !!f && source.files.has(f)))];
  const ask = choice.chatId && !alone ? buildAsk(rows, { ...choice, files: names.length }) : null;
  return { choice, rows, names, ask };
}

const newAsk = (chatId: string, draft: ImportAsk): AskRecord => ({
  chatId,
  messageId: null,
  token: `import-${Crypto.randomUUID()}`,
  answer: 'waiting',
  draft,
});

export async function startImport(source: ExportSource, picked: Picked[], plan: Plan): Promise<string> {
  const { choice, rows, names, ask } = plan;
  const id = Crypto.randomUUID();
  const meta: ImportMeta = {
    v: 1,
    source: 'whatsapp',
    kind: choice.kind,
    title: choice.title,
    chatId: ask ? null : choice.chatId,
    ...(ask && choice.chatId ? { ask: newAsk(choice.chatId, ask) } : {}),
    people: choice.people,
    count: rows.length,
    files: names.length,
    first: rows[0].at,
    last: rows[rows.length - 1].at,
    importedAt: new Date().toISOString(),
  };
  // The key first: a copy nobody can open is worse than none.
  await addImportKeys({ [id]: bytesToB64url(nacl.randomBytes(nacl.secretbox.keyLength)) });
  if (names.length) await keepSource(id, picked);
  const imp: StoredImport = { id, meta, state: 'sending', nextPart: 0, sentSeq: -1, createdAt: meta.importedAt };
  try {
    await saveImport(imp, rows, names.map((name) => ({ name, state: 'waiting', info: null, told: false })));
  } catch (err) {
    await dropFiles(id);
    await dropImportKey(id).catch(() => {});
    throw err;
  }
  set({ list: [...state.list, imp] });
  touched();
  // The key goes in the PIN backup now, and not at its next turn in 12 hours.
  void uploadBackup().catch(() => {});
  void sendAsks();
  void runImports();
  return id;
}

// ── Asking the other side ─────────────────────────────────────────

const OUT_OF_REACH = new Set([401, 408, 429]);

let asking: Promise<void> | null = null;

/** Send the requests that were not sent yet. Safe to call at any time. */
export function sendAsks(): Promise<void> {
  asking ??= askAll().finally(() => {
    asking = null;
  });
  return asking;
}

async function askAll(): Promise<void> {
  await loadImports();
  for (const { id } of state.list.filter((i) => i.meta.ask?.draft && i.meta.ask.answer === 'waiting')) {
    const ask = current(id)?.meta.ask;
    // An admin has nobody to ask: `allowMine` sees to it.
    if (!ask?.draft || isGroupAdmin(getGroupLocal(ask.chatId))) continue;
    const { draft, ...rest } = ask;
    let next: AskRecord;
    try {
      const body = await encryptForChat(ask.chatId, JSON.stringify(draft));
      const dto = await sendMessage(ask.chatId, body, 'import_request', undefined, null, { clientMsgId: ask.token });
      next = { ...rest, messageId: dto.id };
      showToast(t(draft.group ? 'wa_import.ask_sent_group' : 'wa_import.ask_sent'), 'success');
    } catch (err) {
      const refused = err instanceof ApiError && err.status >= 400 && err.status < 500 && !OUT_OF_REACH.has(err.status);
      if (!refused) {
        if (__DEV__) console.warn('[imports] the request waits:', err);
        continue;
      }
      next = { ...rest, answer: 'refused' };
    }
    // Moved or deleted while it was being sent.
    const imp = current(id);
    if (imp?.meta.ask?.token === ask.token) await setMeta(id, { ...imp.meta, ask: next });
    else if (next.messageId !== null) await deleteMessage(next.chatId, next.messageId).catch(() => {});
  }
}

/** Here first: the copy on the server follows when it can. */
async function setMeta(id: string, meta: ImportMeta): Promise<void> {
  await patch(id, { meta });
  touched();
  const imp = current(id);
  if (imp && imp.state !== 'here') await putMeta(imp, await keyOf(id), imp.state === 'done').catch(() => {});
}

/** Made an admin of the group while the request waited: there is nobody left to ask. */
async function allowMine(): Promise<void> {
  for (const { id, meta } of state.list.filter((i) => i.meta.kind === 'group' && i.meta.ask?.answer === 'waiting')) {
    const group = await refreshGroup(meta.ask!.chatId);
    // Answered, moved or deleted while the group was being read.
    const ask = current(id)?.meta.ask;
    if (!group || ask?.answer !== 'waiting' || ask.chatId !== group.id || !isGroupAdmin(group)) continue;
    await moveImport(id, group.id).then(
      () => showToast(t('wa_import.ask_got_yes_group', { name: group.name }), 'success'),
      () => {},
    );
  }
}

/** See what was answered, and put each import where that leaves it. */
export async function settleAsks(): Promise<void> {
  await loadImports();
  await allowMine();
  if (!state.list.some((i) => typeof i.meta.ask?.messageId === 'number')) return;
  const { requests } = await listImportRequests();
  for (const { id } of state.list) {
    const imp = current(id);
    const ask = imp?.meta.ask;
    if (!imp || !ask) continue;
    const meta = settle(
      imp.meta,
      requests.find((r) => r.message_id === ask.messageId),
    );
    if (meta === imp.meta) continue;
    await setMeta(id, meta);
    const said = meta.ask?.answer;
    if (said !== ask.answer && (said === 'yes' || said === 'no')) {
      const chat = getCachedChat(ask.chatId);
      const name = (chat && displayChatName(chat, '', '')) || meta.title;
      showToast(t(`wa_import.ask_got_${said}${meta.kind === 'group' ? '_group' : ''}`, { name }), said === 'yes' ? 'success' : 'info');
    }
  }
}

/** What would be asked to show an import that is already here in another chat. */
export async function askFor(id: string): Promise<ImportAsk | null> {
  const imp = current(id);
  if (!imp) return null;
  const rows = await rowsAfter(id, -1, imp.meta.count + 1);
  return rows.length ? buildAsk(rows, imp.meta) : null;
}

/** Ask the other side of this chat, and show it there once the answer is a yes. */
export async function askToMove(id: string, chatId: string, draft: ImportAsk): Promise<void> {
  const imp = current(id);
  if (!imp) return;
  await takeBack(imp);
  await setMeta(id, { ...imp.meta, chatId: null, ask: newAsk(chatId, draft) });
  await sendAsks();
}

/** A question nobody needs to answer any more. */
async function takeBack({ meta: { ask } }: StoredImport): Promise<void> {
  if (ask && ask.messageId !== null && ask.answer !== 'yes') await deleteMessage(ask.chatId, ask.messageId).catch(() => {});
}

// ── The sealed copy ───────────────────────────────────────────────────────

/** Files said in one part: often enough that little is repeated after a stop. */
const FILES_PER_PART = 20;

let running: Promise<void> | null = null;

/** Carry on with whatever is not on the server yet. Safe to call at any time. */
export function runImports(): Promise<void> {
  running ??= run().finally(() => {
    running = null;
  });
  return running;
}

async function run(): Promise<void> {
  await loadImports();
  const who = getCurrentUser()?.id;
  if (!who) return;
  for (const { id } of state.list.filter((i) => i.state === 'sending')) {
    try {
      await send(id, who);
    } catch (err) {
      const code = err instanceof ApiError ? err.code : '';
      if (code === 'imports_unavailable' || code === 'too_many_imports' || code === 'imports_full') await stayHere(id);
      // Anything else (no connection, the server away) waits for the next time.
      else if (__DEV__) console.warn('[imports] stopped, will carry on later:', err);
    } finally {
      const { [id]: _, ...rest } = state.progress;
      set({ progress: rest });
    }
    if (getCurrentUser()?.id !== who) return;
  }
}

const current = (id: string) => state.list.find((i) => i.id === id);

async function patch(id: string, p: Parameters<typeof updateImport>[1]): Promise<void> {
  await updateImport(id, p);
  set({ list: state.list.map((i) => (i.id === id ? { ...i, ...p } : i)) });
}

const step = (id: string, p: ImportProgress) => set({ progress: { ...state.progress, [id]: p } });

async function keyOf(id: string): Promise<Uint8Array> {
  const key = (await loadImportKeys())[id];
  if (!key) throw new Error('import_key_missing');
  return b64urlToBytes(key);
}

async function putMeta(imp: StoredImport, key: Uint8Array, complete: boolean): Promise<void> {
  await putServerImport(imp.id, { meta: bytesToB64url(sealMeta(imp.id, imp.meta, key)), complete });
}

async function send(id: string, who: string): Promise<void> {
  const key = await keyOf(id);
  await putMeta(current(id)!, key, false);

  // Text first: it is small, and it is what would be missed most.
  const total = current(id)!.meta.count;
  for (;;) {
    const imp = current(id);
    if (!imp || getCurrentUser()?.id !== who) return;
    step(id, { phase: 'text', done: Math.min(total, imp.sentSeq + 1), total });
    const rows = await rowsAfter(id, imp.sentSeq, ROWS_PER_PART);
    if (!rows.length) break;
    const { data, taken } = sealRows(id, imp.nextPart, rows, key);
    await putServerPart(id, imp.nextPart, bytesToB64url(data));
    await patch(id, { nextPart: imp.nextPart + 1, sentSeq: rows[taken - 1].seq });
    await breathe();
  }

  await sendFiles(id, who, key);
  const imp = current(id);
  if (!imp || getCurrentUser()?.id !== who) return;
  await putMeta(imp, key, true);
  await patch(id, { state: 'done' });
  await dropSource(id);
  void refreshUsage();
}

/** The thread and the touch screen get a turn between two heavy steps. */
const breathe = () => new Promise<void>((r) => setTimeout(r, 0));

async function sendFiles(id: string, who: string, key: Uint8Array): Promise<void> {
  const all = await filesOf(id);
  const todo = all.filter((f) => f.state === 'waiting');
  let done = all.length - todo.length;
  let source: ExportSource | null = null;
  let full = false;
  for (const f of todo) {
    if (!current(id) || getCurrentUser()?.id !== who) return;
    step(id, { phase: 'files', done, total: all.length });
    source ??= await openKept(id);
    // The export went away (a cleared app): what was not read is not there.
    const entry = source?.files.get(f.name);
    let bytes: Uint8Array | null = null;
    try {
      bytes = entry && entry.size <= MAX_FILE ? entry.read() : null;
    } catch {
      bytes = null;
    }
    if (!bytes) {
      await setFile(id, f.name, 'gone', null);
    } else {
      const mime = mimeOfFile(f.name);
      const info: FileInfo = { mime, size: bytes.length, ...measure(bytes, mime) };
      const sent: FileInfo | 'full' | 'refused' = full ? 'full' : await sendFile(id, bytes, info);
      full ||= sent === 'full';
      if (typeof sent === 'object') await setFile(id, f.name, 'kept', sent);
      else {
        await setFile(id, f.name, 'here', { ...info, uri: await saveHere(id, f.name, bytes, mime) });
        set({ onlyHere: { ...state.onlyHere, [id]: (state.onlyHere[id] ?? 0) + 1 } });
      }
    }
    done++;
    touched();
    if (done % FILES_PER_PART === 0) await tellFiles(id, key);
    await breathe();
  }
  await tellFiles(id, key);
}

/** Asking again would not change the answer to these. */
const REFUSED = new Set([400, 413, 415, 422]);

/** `full`: no room left for this one or any other. `refused`: not this one. */
async function sendFile(id: string, bytes: Uint8Array, info: FileInfo): Promise<FileInfo | 'full' | 'refused'> {
  const mk = generateMediaKey();
  let mediaId: string;
  try {
    mediaId = await uploadSealed(encryptMediaBytes(bytes, mk));
  } catch (err) {
    if (err instanceof ApiError && REFUSED.has(err.status)) return 'refused';
    throw err;
  }
  try {
    await claimServerFiles(id, [mediaId]);
  } catch (err) {
    // Nothing would ever remove an upload no import owns.
    await deleteMedia(mediaId).catch(() => {});
    if (err instanceof ApiError && err.code === 'imports_full') return 'full';
    throw err;
  }
  rememberOpened(mediaId, bytes, info.mime);
  return { ...info, id: mediaId, key: mk.key, nonce: mk.nonce };
}

/** Put in the copy where its files are, or another phone would not find them. */
async function tellFiles(id: string, key: Uint8Array): Promise<void> {
  const fresh = (await filesOf(id)).filter((f) => f.state === 'kept' && !f.told && f.info);
  const imp = current(id);
  if (!fresh.length || !imp) return;
  const n = imp.nextPart;
  const data = sealPart(id, n, { rows: [], files: fresh.map((f) => ({ name: f.name, info: f.info! })) }, key);
  await putServerPart(id, n, bytesToB64url(data));
  await filesTold(id, fresh.map((f) => f.name), n + 1);
  set({ list: state.list.map((i) => (i.id === id ? { ...i, nextPart: n + 1 } : i)) });
}

/** The server takes no copy: the import lives on this phone, files included. */
async function stayHere(id: string): Promise<void> {
  const source = await openKept(id);
  let here = 0;
  for (const f of await filesOf(id)) {
    if (f.state !== 'waiting') continue;
    const mime = mimeOfFile(f.name);
    let bytes: Uint8Array | null = null;
    try {
      bytes = source?.files.get(f.name)?.read() ?? null;
    } catch {
      bytes = null;
    }
    if (bytes) {
      here++;
      const info: FileInfo = { mime, size: bytes.length, ...measure(bytes, mime) };
      await setFile(id, f.name, 'here', { ...info, uri: await saveHere(id, f.name, bytes, mime) });
    } else await setFile(id, f.name, 'gone', null);
    await breathe();
  }
  await patch(id, { state: 'here' });
  await dropSource(id);
  set({ onlyHere: { ...state.onlyHere, [id]: (state.onlyHere[id] ?? 0) + here } });
  touched();
}

// ── The copy, back on a phone ─────────────────────────────────────────────

let syncing: Promise<void> | null = null;

/** Bring here what the server has and this phone does not, and carry on sending. */
export function syncImports(): Promise<void> {
  syncing ??= sync()
    .catch(() => {})
    .finally(() => {
      syncing = null;
    });
  return syncing;
}

async function sync(): Promise<void> {
  const who = getCurrentUser()?.id;
  if (!who) return;
  await loadImports();
  void sendAsks();
  void runImports();
  const remote = await listServerImports();
  if (getCurrentUser()?.id !== who) return;
  set({ usedBytes: remote.used_bytes, maxBytes: remote.max_bytes });

  const there = new Set(remote.imports.map((i) => i.id));
  // Finished here and gone from there: it was deleted on another phone.
  for (const imp of state.list.filter((i) => i.state === 'done' && !there.has(i.id))) await forgetHere(imp.id);

  const keys = await loadImportKeys();
  await followMoves(remote.imports, keys);
  const missing = remote.imports.filter((i) => !current(i.id));
  const open = missing.filter((i) => keys[i.id]);
  set({ sealed: missing.filter((i) => !keys[i.id]).map((i) => i.id), restoring: open.length > 0 });
  try {
    for (const dto of open) {
      if (getCurrentUser()?.id !== who) return;
      await restore(dto, b64urlToBytes(keys[dto.id])).catch((err) => {
        if (__DEV__) console.warn('[imports] could not bring one back:', err);
      });
    }
  } finally {
    set({ restoring: false });
  }
  await settleAsks();
}

/** Moved to another chat on another phone: the same here. */
async function followMoves(there: ImportDTO[], keys: Record<string, string>): Promise<void> {
  for (const dto of there) {
    const imp = current(dto.id);
    // One still being sent says more here than there.
    if (!imp || imp.state !== 'done' || !keys[dto.id] || imp.meta.ask?.draft) continue;
    const meta = openMeta(dto.id, b64urlToBytes(dto.meta), b64urlToBytes(keys[dto.id]));
    if (!meta || JSON.stringify(meta) === JSON.stringify(imp.meta)) continue;
    await patch(dto.id, { meta });
    touched();
  }
}

async function restore(dto: ImportDTO, key: Uint8Array): Promise<void> {
  const meta = openMeta(dto.id, b64urlToBytes(dto.meta), key);
  if (!meta) throw new Error('import_unreadable');
  const rows: ImportRow[] = [];
  const files = new Map<string, StoredFile>();
  for (let n = 0; n < dto.parts; n++) {
    const part = openPart(dto.id, n, b64urlToBytes((await getServerPart(dto.id, n)).data), key);
    if (!part) throw new Error('import_part_unreadable');
    rows.push(...part.rows);
    for (const f of part.files) files.set(f.name, { name: f.name, state: 'kept', info: f.info, told: true });
  }
  // A file the other phone never got to send is not coming any more.
  for (const r of rows) {
    if (r.file && !files.has(r.file)) files.set(r.file, { name: r.file, state: 'gone', info: null, told: true });
  }
  const imp: StoredImport = {
    id: dto.id,
    meta,
    state: 'done',
    nextPart: dto.parts,
    sentSeq: rows.length ? rows[rows.length - 1].seq : -1,
    createdAt: dto.created_at,
  };
  await saveImport(imp, rows, [...files.values()]);
  set({ list: [...state.list, imp].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1)) });
  touched();
}

async function refreshUsage(): Promise<void> {
  const r = await listServerImports().catch(() => null);
  if (r) set({ usedBytes: r.used_bytes, maxBytes: r.max_bytes });
}

// ── Changing and removing ─────────────────────────────────────────────────

/** Keep it on its own, or show it where there is nobody to ask: the chat with oneself, a group one runs. */
export async function moveImport(id: string, chatId: string | null): Promise<void> {
  const imp = current(id);
  if (!imp || (imp.meta.chatId === chatId && !imp.meta.ask)) return;
  const { ask: _, ...rest } = imp.meta;
  const meta = { ...rest, chatId };
  if (imp.state !== 'here') await putMeta({ ...imp, meta }, await keyOf(id), imp.state === 'done');
  await patch(id, { meta });
  touched();
  await takeBack(imp);
}

/** Delete it everywhere: here, and the copy with its files. */
export async function deleteImport(id: string): Promise<void> {
  const imp = current(id);
  try {
    await deleteServerImport(id);
  } catch (err) {
    // It never got there, or another phone deleted it already.
    if (!(err instanceof ApiError && err.status === 404)) throw err;
  }
  await forgetHere(id);
  if (imp) await takeBack(imp);
  void refreshUsage();
}

/** Give up the copies that cannot be opened here, so that they stop taking up room. */
export async function deleteSealed(): Promise<void> {
  for (const id of state.sealed) {
    await deleteServerImport(id).catch((err) => {
      if (!(err instanceof ApiError && err.status === 404)) throw err;
    });
    set({ sealed: state.sealed.filter((s) => s !== id) });
  }
  void refreshUsage();
}

async function forgetHere(id: string): Promise<void> {
  await removeImport(id);
  await dropFiles(id);
  await dropImportKey(id).catch(() => {});
  const { [id]: _, ...onlyHere } = state.onlyHere;
  set({ list: state.list.filter((i) => i.id !== id), onlyHere });
  touched();
}

/** Why signing out would lose something: no PIN to open the copy with, or no whole copy yet. */
export async function importsAtRisk(): Promise<'no_pin' | 'unsent' | null> {
  await loadImports();
  if (!state.list.length) return null;
  if (state.list.some((i) => i.state !== 'done') || Object.keys(state.onlyHere).length) return 'unsent';
  return (await backupOnThisPhone().catch(() => true)) ? null : 'no_pin';
}

/** Signing out: the rows go with the database, the rest is here. */
export async function resetImports(): Promise<void> {
  for (const i of state.list) await removeImport(i.id).catch(() => {});
  state = EMPTY;
  version++;
  forgetImportKeys();
  await dropFiles();
  listeners.forEach((l) => l());
}

// Something answered again: carry on.
onRealtimeOpen(() => {
  if (state.list.some((i) => i.meta.ask?.draft)) void sendAsks();
  if (state.list.some((i) => i.state === 'sending')) void runImports();
  // An answer may have come while nothing was connected.
  void settleAsks().catch(() => {});
});

export const importsOfChat = (list: StoredImport[], chatId: string | undefined) =>
  chatId ? list.filter((i) => i.meta.chatId === chatId) : [];
