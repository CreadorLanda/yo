import { beforeEach, expect, mock, test } from 'bun:test';
import { strToU8, zipSync } from 'fflate';

import type { ImportDTO } from '@/data/api/imports';
import type { Message } from '@/data/mock';

/** An export read, kept, sealed and sent; asked about; and back on another phone (#771). */

class ApiError extends Error {
  constructor(public status: number, public code: string) {
    super(code);
  }
}
const ok = <T>(v: T) => Promise.resolve(v);
(globalThis as unknown as { __DEV__: boolean }).__DEV__ = false;

// ── The server ────────────────────────────────────────────────────────────
type Kept = { meta: string; complete: boolean; parts: string[]; files: string[] };
let server: Record<string, Kept> = {};
let uploads: Record<string, Uint8Array> = {};
let requests: { chat_id: string; message_id: number; ours: number; not_ours: number }[] = [];
let sent: { chat: string; body: string; type: string; token?: string }[] = [];
let removed: number[] = [];
let failPart: ((n: number) => Error | null) | null = null;
let failAsk: Error | null = null;
let failClaim: Error | null = null;
let failPut: Error | null = null;
let nextId = 1;

mock.module('expo-crypto', () => ({
  getRandomBytes: (n: number) => crypto.getRandomValues(new Uint8Array(n)),
  randomUUID: () => crypto.randomUUID(),
}));
mock.module('@/i18n', () => ({ t: (k: string) => k, getLocale: () => 'pt' }));
mock.module('@/data/api/client', () => ({
  ApiError,
  getBaseUrl: () => 'http://server',
  api: {
    upload: (_: string, form: FormData) =>
      (form.get('file') as Blob).arrayBuffer().then((b) => {
        const id = `m${nextId++}`;
        uploads[id] = new Uint8Array(b);
        return { id };
      }),
  },
}));
mock.module('@/data/api/imports', () => ({
  listServerImports: () =>
    ok({
      imports: Object.entries(server).map(([id, k]) => ({ id, meta: k.meta, parts: k.parts.length, files: k.files.length, bytes: 0, complete: k.complete, created_at: '2026-01-01', updated_at: '' }) satisfies ImportDTO),
      used_bytes: 5,
      max_bytes: 100,
    }),
  putServerImport: (id: string, b: { meta: string; complete: boolean }) => {
    if (failPut) return Promise.reject(failPut);
    server[id] = { ...(server[id] ?? { parts: [], files: [] }), ...b };
    return ok(undefined);
  },
  getServerPart: (id: string, n: number) => ok({ data: server[id].parts[n] }),
  putServerPart: (id: string, n: number, data: string) => {
    const no = failPart?.(n);
    if (no) return Promise.reject(no);
    server[id].parts[n] = data;
    return ok(undefined);
  },
  claimServerFiles: (id: string, ids: string[]) => {
    if (failClaim) return Promise.reject(failClaim);
    server[id].files.push(...ids);
    return ok(undefined);
  },
  deleteServerImport: (id: string) => {
    if (!server[id]) return Promise.reject(new ApiError(404, 'import_not_found'));
    delete server[id];
    return ok(undefined);
  },
}));
mock.module('@/data/api/media', () => ({
  mediaFileURL: (id: string) => `http://server/api/media/${id}/file`,
  deleteMedia: (id: string) => {
    delete uploads[id];
    return ok(undefined);
  },
}));
mock.module('@/data/api/messages', () => ({
  sendMessage: (chat: string, body: string, type: string, _: unknown, __: unknown, o: { clientMsgId?: string }) => {
    if (failAsk) return Promise.reject(failAsk);
    sent.push({ chat, body, type, token: o.clientMsgId });
    const message_id = 700 + sent.length;
    requests.push({ chat_id: chat, message_id, ours: 0, not_ours: 0 });
    return ok({ id: message_id });
  },
  deleteMessage: (_: string, id: number) => {
    removed.push(id);
    requests = requests.filter((r) => r.message_id !== id);
    return ok(undefined);
  },
  listImportRequests: () => ok({ requests }),
}));

// ── The rest of the phone ─────────────────────────────────────────────────
let secrets: Record<string, string> = {};
let backups = 0;
let toasts: string[] = [];
mock.module('@/data/db/secrets', () => ({
  getSecret: (k: string) => ok(secrets[k] ?? null),
  setSecret: (k: string, v: string) => {
    secrets[k] = v;
    return ok(undefined);
  },
}));
mock.module('@/data/auth-store', () => ({ getCurrentUser: () => ({ id: 'me' }) }));
mock.module('@/data/chat-store', () => ({ getCachedChat: (id: string) => ({ id, title: 'Ana Bela' }) }));
/** Who runs each group, and what this phone last knew of it. */
let admins: Record<string, string> = {};
let known: Record<string, string> = {};
const groupOf = (id: string, admin?: string) => ({ id, name: 'Turma', members: [{ id: admin, role: 'admin' }] });
mock.module('@/data/group-store', () => ({
  getGroupLocal: (id: string) => groupOf(id, known[id]),
  refreshGroup: (id: string) => ok(groupOf(id, (known[id] = admins[id]))),
  isGroupAdmin: (g?: { members: { id?: string }[] }) => g?.members[0].id === 'me',
}));
mock.module('@/data/chat-identity', () => ({ displayChatName: (c: { title: string }) => c.title }));
mock.module('@/data/key-backup-store', () => ({ backupOnThisPhone: () => ok(true), uploadBackup: () => ok(void backups++) }));
mock.module('@/data/outbox', () => ({ encryptForChat: (_: string, plain: string) => ok(`sealed:${plain}`) }));
mock.module('@/data/realtime-keeper', () => ({ onRealtimeOpen: () => () => {} }));
mock.module('@/data/toast-store', () => ({ showToast: (m: string) => void toasts.push(m) }));
mock.module('@/data/media-cache', () => ({ formatBytes: (n: number) => `${n} B` }));
mock.module('@/data/message-map', () => ({ formatMsgTime: (iso: string) => iso.slice(11, 16), STICKER_BUBBLE_SIZE: 160 }));
// The browser's twins keep everything in memory, which is what a test wants.
mock.module('@/data/db/imports', () => require('../data/db/imports.web.ts'));
mock.module('@/data/whatsapp/files', () => require('../data/whatsapp/files.web.ts'));

const store = await import('@/data/imports-store');
const { importedBefore } = await import('@/data/db/imports');
const { openPicked } = await import('@/data/whatsapp/files');
const { parseExport } = await import('@/data/whatsapp/parse');
const { decryptMediaBytes } = await import('@/data/crypto/media-crypto');
const thread = await import('@/data/whatsapp/thread');

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0, 30, 0, 0, 0, 20, 8, 6, 0, 0, 0]);
const line = (n: number, who: string, text: string) => `12/01/24, 21:${String(n).padStart(2, '0')} - ${who}: ${text}`;
const TEXT = [line(1, 'Eu', 'Olá'), line(2, 'Ana Bela', 'Boa noite'), line(3, 'Ana Bela', 'IMG-1.png (ficheiro anexado)'), line(4, 'Eu', 'Que vista')];

async function bring(chatId: string | null, text = TEXT, alone = false, kind: 'direct' | 'group' = 'direct') {
  const zip = zipSync({ 'Conversa do WhatsApp com Ana Bela.txt': strToU8(text.join('\n')), 'IMG-1.png': PNG });
  const picked = [{ name: 'Ana.zip', uri: '', blob: new Blob([zip]) }];
  const source = await openPicked(picked);
  const chat = parseExport(source.text, { files: source.files.keys() });
  const people = chat.people.map((p) => (p.name === 'Eu' ? { name: p.name, me: true } : { name: p.name, userId: 'ana' }));
  const plan = await store.planImport(source, chat, { kind, title: 'Ana Bela', chatId, people }, alone);
  return { plan, id: await store.startImport(source, picked, plan) };
}
const settled = async () => {
  await store.sendAsks();
  await store.runImports();
};
const get = (id: string) => store.importsState().list.find((i) => i.id === id)!;
/** The same account on a phone with none of this, but for its keys. */
async function newPhone(withKeys: boolean) {
  const keys = { ...secrets };
  await store.resetImports();
  secrets = withKeys ? keys : {};
}

beforeEach(async () => {
  await store.resetImports();
  [server, uploads, secrets] = [{}, {}, {}];
  [requests, sent, removed, toasts] = [[], [], [], []];
  failPart = failAsk = failClaim = failPut = null;
  [admins, known] = [{}, {}];
  backups = 0;
});

test('o texto e as fotografias seguem cifrados, e a chave não', async () => {
  const { id } = await bring(null);
  await settled();
  expect(get(id).state).toBe('done');
  expect(server[id].complete).toBe(true);
  expect(server[id].files).toHaveLength(1);
  const wire = JSON.stringify(server) + Object.values(uploads).map((u) => Buffer.from(u).toString('latin1')).join('');
  for (const secret of ['Boa noite', 'Ana Bela', 'IMG-1', 'IHDR', Object.values(JSON.parse(secrets['imports.keys.v1.me']) as Record<string, string>)[0]]) {
    expect(wire).not.toContain(secret);
  }
  expect(backups).toBe(1);
  expect(sent).toEqual([]);
});

test('noutro telemóvel, com a chave, volta tudo igual', async () => {
  const { id } = await bring(null);
  await settled();
  const before = await importedBefore([id], null, 99);
  await newPhone(true);
  await store.syncImports();
  expect(await importedBefore([id], null, 99)).toEqual(before);
  const photo = before.find((r) => r.kind === 'image')!;
  expect(photo.info).toMatchObject({ w: 30, h: 20, mime: 'image/png' });
  expect(decryptMediaBytes(uploads[photo.info!.id!], { key: photo.info!.key!, nonce: photo.info!.nonce! })).toEqual(PNG);
});

test('sem a chave, a cópia fica por abrir e pode ser eliminada', async () => {
  const { id } = await bring(null);
  await settled();
  await newPhone(false);
  await store.syncImports();
  expect(store.importsState()).toMatchObject({ list: [], sealed: [id] });
  await store.deleteSealed();
  expect(server).toEqual({});
  expect(store.importsState().sealed).toEqual([]);
});

test('uma falha a meio continua depois, sem repetir nem perder', async () => {
  failPart = (n) => (n === 1 ? new Error('Network request failed') : null);
  const { id } = await bring(null);
  await settled();
  expect(get(id).state).toBe('sending');
  expect(server[id].complete).toBe(false);
  failPart = null;
  await store.runImports();
  expect(get(id).state).toBe('done');
  expect(server[id].files).toHaveLength(1);
  expect(Object.keys(uploads)).toHaveLength(1);
});

test('sem espaço para o ficheiro, ele fica neste telemóvel e o texto segue', async () => {
  failClaim = new ApiError(413, 'imports_full');
  const { id } = await bring(null);
  await settled();
  expect(get(id).state).toBe('done');
  expect(uploads).toEqual({});
  expect(store.importsState().onlyHere).toEqual({ [id]: 1 });
  expect(await store.importsAtRisk()).toBe('unsent');
});

test('um servidor que não guarda cópias deixa tudo no telemóvel', async () => {
  failPut = new ApiError(503, 'imports_unavailable');
  const { id } = await bring(null);
  await settled();
  expect(get(id).state).toBe('here');
  expect((await importedBefore([id], null, 99)).find((r) => r.kind === 'image')).toMatchObject({ fileState: 'here' });
});

test('na conversa com alguém, só entra depois de um sim', async () => {
  const { id, plan } = await bring('c1');
  await settled();
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ chat: 'c1', type: 'import_request' });
  expect(JSON.parse(sent[0].body.slice(7))).toEqual(JSON.parse(JSON.stringify(plan.ask)));
  expect(store.importsOfChat(store.importsState().list, 'c1')).toEqual([]);

  requests[0].ours = 1;
  await store.settleAsks();
  expect(store.importsOfChat(store.importsState().list, 'c1').map((i) => i.id)).toEqual([id]);
  expect(toasts).toEqual(['wa_import.ask_sent', 'wa_import.ask_got_yes']);

  // Muda de ideias: sai da conversa e fica como arquivo.
  Object.assign(requests[0], { ours: 0, not_ours: 1 });
  await store.settleAsks();
  expect(get(id).meta).toMatchObject({ chatId: null, ask: { answer: 'no' } });
  expect(toasts).toEqual(['wa_import.ask_sent', 'wa_import.ask_got_yes', 'wa_import.ask_got_no']);
});

test('o pedido espera pela ligação, e segue uma só vez', async () => {
  failAsk = new Error('Network request failed');
  const { id } = await bring('c1');
  await settled();
  expect(get(id).meta.ask).toMatchObject({ messageId: null, answer: 'waiting' });
  failAsk = null;
  await store.sendAsks();
  await store.sendAsks();
  expect(sent).toHaveLength(1);
  expect(get(id).meta.ask).toMatchObject({ messageId: 701 });
  expect(get(id).meta.ask?.draft).toBeUndefined();
});

test('um pedido que o servidor não aceita fica dito como tal', async () => {
  failAsk = new ApiError(403, 'import_request_not_allowed');
  const { id } = await bring('c1');
  await settled();
  expect(get(id).meta).toMatchObject({ chatId: null, ask: { answer: 'refused' } });
  failAsk = null;
  await store.sendAsks();
  expect(sent).toEqual([]);
});

test('a resposta dada enquanto estava noutro telemóvel também conta', async () => {
  const { id } = await bring('c1');
  await settled();
  await newPhone(true);
  requests[0].ours = 1;
  await store.syncImports();
  expect(get(id).meta.chatId).toBe('c1');
});

test('na conversa consigo próprio não há a quem perguntar', async () => {
  const { id } = await bring('self', TEXT, true);
  await settled();
  expect(sent).toEqual([]);
  expect(get(id).meta.chatId).toBe('self');
});

test('num grupo, quem não é admin espera pela autorização de um', async () => {
  admins = { g1: 'ana' };
  const { id } = await bring('g1', TEXT, false, 'group');
  await settled();
  expect(sent).toHaveLength(1);
  await store.settleAsks();
  expect(get(id).meta).toMatchObject({ chatId: null, ask: { chatId: 'g1', answer: 'waiting' } });

  Object.assign(requests[0], { not_ours: 1 });
  await store.settleAsks();
  // Outro admin pode autorizar o que o primeiro não autorizou.
  Object.assign(requests[0], { ours: 1 });
  await store.settleAsks();
  expect(get(id).meta.chatId).toBe('g1');
  expect(toasts).toEqual(['wa_import.ask_sent_group', 'wa_import.ask_got_no_group', 'wa_import.ask_got_yes_group']);
});

test('num grupo, um admin não pede a ninguém', async () => {
  admins = { g1: 'me' };
  const { id } = await bring('g1', TEXT, true, 'group');
  await settled();
  await store.settleAsks();
  expect(sent).toEqual([]);
  expect(get(id).meta.chatId).toBe('g1');
  expect(get(id).meta.ask).toBeUndefined();
});

test('quem passa a admin enquanto espera deixa de precisar da resposta', async () => {
  admins = { g1: 'ana' };
  const { id } = await bring('g1', TEXT, false, 'group');
  await settled();
  admins = { g1: 'me' };
  await store.settleAsks();
  expect(get(id).meta.chatId).toBe('g1');
  expect(get(id).meta.ask).toBeUndefined();
  // O pedido sai do grupo: já não há quem tenha de responder.
  expect(removed).toEqual([701]);
  expect(toasts.at(-1)).toBe('wa_import.ask_got_yes_group');
});

test('o que este telemóvel sabia do grupo não chega para autorizar', async () => {
  // Era admin quando a lista foi lida, e deixou de ser.
  [known, admins] = [{ g1: 'me' }, { g1: 'ana' }];
  const { id } = await bring('g1', TEXT, false, 'group');
  await settled();
  await store.settleAsks();
  expect(get(id).meta.chatId).toBeNull();
  await store.sendAsks();
  expect(sent).toHaveLength(1);
});

test('voltar a importar traz só o que é novo', async () => {
  const { id } = await bring('c1');
  await settled();
  await expect(bring('c1')).rejects.toThrow(store.NothingNew);
  const more = await bring('c1', [...TEXT, line(9, 'Ana Bela', 'Até amanhã')]);
  await settled();
  expect((await importedBefore([more.id], null, 99)).map((r) => r.text)).toEqual(['Até amanhã']);
  expect(more.id).not.toBe(id);
});

test('eliminar leva a cópia, a chave e o pedido sem resposta', async () => {
  const { id } = await bring('c1');
  await settled();
  await store.deleteImport(id);
  expect(server).toEqual({});
  expect(removed).toEqual([701]);
  expect(secrets['imports.keys.v1.me']).toBe('{}');
  expect(store.importsState().list).toEqual([]);
});

test('o que se elimina num telemóvel sai do outro', async () => {
  const { id } = await bring(null);
  await settled();
  delete server[id];
  await store.syncImports();
  expect(store.importsState().list).toEqual([]);
});

// ── In the thread ─────────────────────────────────────────────────────────

test('cada mensagem tem a sua forma e a sua marca', async () => {
  const { id } = await bring(null);
  await settled();
  const rows = (await importedBefore([id], null, 99)).reverse();
  const shown = rows.map((r) => thread.toMessage(r, get(id), (u) => `face-${u}`));
  expect(shown.map((m) => [m.fromMe, m.imported, m.senderAvatarUri])).toEqual([
    [true, 'whatsapp', undefined],
    [false, 'whatsapp', 'face-ana'],
    [false, 'whatsapp', 'face-ana'],
    [true, 'whatsapp', undefined],
  ]);
  expect(shown[2].media).toMatchObject({ type: 'image', width: 30, height: 20, key: { key: expect.any(String) } });
  // Sem o ficheiro, diz-se o que faltou.
  expect(thread.toMessage({ ...rows[2], file: undefined, info: undefined }, get(id)).importNote).toBe('wa_import.missing_image');
  expect(thread.toMessage({ ...rows[2], info: undefined, fileState: 'waiting' }, get(id)).importNote).toBe('wa_import.file_waiting');
});

const at = (id: string, s: number) => ({ id, text: '', fromMe: false, timestamp: '', sentAt: new Date(s * 1000).toISOString() }) as Message;

test('as importadas ficam no seu lugar no tempo', () => {
  const pending = { ...at('p', 0), sentAt: undefined };
  const ids = (l: Message[]) => l.map((m) => m.id).join('');
  expect(ids(thread.mergeByTime([at('b', 20), pending, at('d', 40)], [at('a', 10), at('c', 30), at('e', 50)]))).toBe('abpcde');
  expect(ids(thread.mergeByTime([], [at('a', 1)]))).toBe('a');
  expect(thread.loadedSince([pending, at('b', 20)], false)).toBe(20_000);
  expect(thread.loadedSince([at('b', 20)], true)).toBe(-Infinity);
  expect(thread.loadedSince([], false)).toBe(Infinity);
});

test('a pesquisa na conversa só procura o que uma importação pode ter', () => {
  expect(thread.importSearch('  ', 'all')).toBeNull();
  expect(thread.importSearch('olá', 'all')).toEqual({ text: 'olá' });
  expect(thread.importSearch('', 'links')).toEqual({ text: '', links: true });
  expect(thread.importSearch('olá', 'unread')).toBeNull();
});
