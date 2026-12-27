import { beforeEach, expect, mock, test } from 'bun:test';

/** O que outra app entrega: chega, espera pelo ecrã que pergunta para onde vai, e é apagado depois. */
type Shared = { files: { name: string; uri: string; mimeType: string | null; size: number }[]; text: string | null };
let shared: Shared | null = null;
let ring: (() => void) | null = null;
mock.module('react-native', () => ({ Keyboard: { dismiss() {} }, Platform: { OS: 'ios' } }));
mock.module('@/modules/shared-files', () => ({
  takeShared: async () => {
    const s = shared;
    shared = null;
    return s;
  },
  onShared: (fn: () => void) => ((ring = fn), () => void (ring = null)),
}));

const disk = new Set<string>();
const deleted: string[] = [];
class Entry {
  uri: string;
  constructor(...parts: (string | { uri: string })[]) {
    this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/').replace(/\/+$/, '');
  }
  get exists() {
    return [...disk].some((f) => f === this.uri || f.startsWith(`${this.uri}/`));
  }
  get size() {
    return 42;
  }
  get parentDirectory() {
    return new Entry(this.uri.slice(0, this.uri.lastIndexOf('/')));
  }
  create() {}
  move(to: Entry) {
    if (!disk.delete(this.uri)) throw new Error('missing');
    disk.add(to.uri);
  }
  delete() {
    deleted.push(this.uri);
    for (const f of [...disk]) if (f === this.uri || f.startsWith(`${this.uri}/`)) disk.delete(f);
  }
}
mock.module('expo-file-system', () => ({ File: Entry, Directory: Entry, Paths: { cache: 'file:///cache' } }));
mock.module('@/data/whatsapp/files', () => ({ holdsChatAt: () => false }));

/** O que o ecrã veria. */
let seen: (() => { id: number; files: Shared['files']; text: string | null; receiving?: boolean } | null) | null = null;
const react = await import('react');
mock.module('react', () => ({ ...react, useSyncExternalStore: (_: unknown, get: () => never) => ((seen = get), get()) }));

const { redirectSystemPath } = await import('../app/+native-intent');
const { finishShare, startReceivingShares, useIncomingShare: readShare } = await import('@/data/incoming-share');
const { takeIncomingStickerFiles } = await import('@/data/incoming-sticker-files');
readShare();
const now = () => seen!();
const open = (path: string, initial = false) => {
  if (path.startsWith('file:')) disk.add(path);
  return redirectSystemPath({ path, initial });
};
const one = (name: string): Shared => ({ files: [{ name, uri: `file:///cache/shared-in/u/0/${name}`, mimeType: null, size: 1 }], text: null });

beforeEach(() => {
  finishShare();
  takeIncomingStickerFiles();
  disk.clear();
  deleted.length = 0;
  shared = null;
});

test('Android: o que abriu a app e o que chega com ela aberta', async () => {
  let shown = 0;
  let failed = 0;
  shared = one('a.jpg');
  startReceivingShares(() => shown++, () => failed++, () => failed++);
  await Bun.sleep(1);
  expect([shown, now()?.files[0].name]).toEqual([1, 'a.jpg']);

  // Com a app aberta o ecrã aparece logo, antes de o ficheiro ter sido copiado.
  shared = one('b.mp4');
  const first = now()!.id;
  ring!();
  expect([shown, now()?.receiving, now()?.files.length]).toEqual([2, true, 0]);
  await Bun.sleep(1);
  expect([now()?.receiving, now()?.files[0].name, now()!.id > first]).toEqual([undefined, 'b.mp4', true]);

  // Só texto também é uma partilha.
  shared = { files: [], text: 'https://exemplo.com' };
  ring!();
  await Bun.sleep(1);
  expect(now()?.text).toBe('https://exemplo.com');
  expect(failed).toBe(0);

  // Não chegou nada: é dito, e o ecrã fecha.
  ring!();
  await Bun.sleep(1);
  expect([failed, now()]).toEqual([1, null]);
});

test('sem nada partilhado, abrir a app não mostra nada nem diz que falhou', async () => {
  let shown = 0;
  disk.add('file:///cache/shared-in/antigo/0/x.jpg');
  startReceivingShares(() => shown++, () => shown++, () => shown++);
  await Bun.sleep(1);
  expect([shown, now()]).toEqual([0, null]);
  // O que uma partilha anterior deixou é apagado.
  expect([...disk]).toEqual([]);
});

test('iPhone: um ficheiro aberto com a app espera por ela, fora da caixa de entrada', async () => {
  let shown = 0;
  expect(open('file:///Inbox/conta%20de%20luz.pdf', true)).toBe('/');
  expect(now()?.files).toEqual([
    { name: 'conta de luz.pdf', uri: expect.stringContaining('file:///cache/shared-in/'), mimeType: null, size: 42 },
  ] as never);
  expect([...disk].some((f) => f.startsWith('file:///Inbox'))).toBe(false);
  startReceivingShares(() => shown++, () => {}, () => {});
  await Bun.sleep(1);
  expect(shown).toBe(1);
  // Já estava à espera quando a app abriu: não é apagado com os restos.
  expect(disk.size).toBe(1);

  // Vários chegam uns a seguir aos outros e são uma só partilha. A app fica onde está.
  const id = now()!.id;
  expect(open('file:///Inbox/foto.jpg')).toBe('');
  expect(now()?.files.map((f) => f.name)).toEqual(['conta de luz.pdf', 'foto.jpg']);
  expect(now()!.id).toBe(id);
});

test('um pacote de figurinhas vai para as figurinhas, uma fotografia pergunta primeiro, e um link passa', () => {
  expect(open('file:///Inbox/gatos.wastickers')).toBe('/stickers');
  expect(takeIncomingStickerFiles().map((f) => f.name)).toEqual(['gatos.wastickers']);
  expect(now()).toBeNull();
  for (const name of ['a.png', 'b.webp', 'c.zip']) expect(open(`file:///Inbox/${name}`)).toBe('');
  expect(now()?.files.length).toBe(3);
  expect(open('zwosocial://chat/1')).toBe('zwosocial://chat/1');
  expect(open('https://zwosocial.com/a.pdf')).toBe('https://zwosocial.com/a.pdf');
});

test('depois de enviado é apagado, menos o que um estado ainda está a usar', async () => {
  open('file:///Inbox/a.jpg');
  const uri = now()!.files[0].uri;
  finishShare(true);
  expect([now(), disk.has(uri)]).toEqual([null, true]);
  open('file:///Inbox/b.jpg');
  finishShare();
  // Só o desta partilha: o do estado continua lá.
  expect([...disk]).toEqual([uri]);

  // Um ficheiro que não é da pasta nunca é apagado.
  deleted.length = 0;
  shared = { files: [{ name: 'x', uri: 'file:///outro/sitio/x', mimeType: null, size: 1 }], text: null };
  startReceivingShares(() => {}, () => {}, () => {});
  await Bun.sleep(1);
  deleted.length = 0;
  finishShare();
  expect(deleted).toEqual([]);
});
