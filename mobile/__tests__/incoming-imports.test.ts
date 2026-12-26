import { beforeEach, expect, mock, test } from 'bun:test';

/** A file the system opens the app with: a conversation, stickers, or neither (#771, #586). */
let holds = false;
let opened: string[] = [];
let shared: { files: { name: string; uri: string }[]; text: string | null } | null = null;
let ring: (() => void) | null = null;
mock.module('@/data/whatsapp/files', () => ({ holdsChatAt: (uri: string) => (opened.push(uri), holds) }));
mock.module('@/modules/shared-files', () => ({
  takeShared: async () => {
    const s = shared;
    shared = null;
    return s;
  },
  onShared: (fn: () => void) => ((ring = fn), () => void (ring = null)),
}));

const { redirectSystemPath } = await import('../app/+native-intent');
const { startReceivingExports, takeOpenedExport } = await import('@/data/incoming-imports');
const { takeIncomingStickerFiles } = await import('@/data/incoming-sticker-files');
const go = (path: string) => redirectSystemPath({ path, initial: true });

beforeEach(() => {
  holds = false;
  opened = [];
  takeIncomingStickerFiles();
});

test('uma conversa vai para o ecrã de importar, pelo nome ou pelo que traz', () => {
  expect(go('file:///Inbox/WhatsApp%20Chat%20-%20Ana.zip')).toBe('/whatsapp-import');
  expect(opened).toEqual([]);
  holds = true;
  expect(go('file:///Inbox/ana.zip')).toBe('/whatsapp-import');
});

test('as figurinhas continuam a ir para as figurinhas, e o resto passa', () => {
  expect(go('file:///Inbox/gatos.zip')).toBe('/stickers');
  expect(takeIncomingStickerFiles().map((f) => f.name)).toEqual(['gatos.zip']);
  expect(go('zwosocial://chat/1')).toBe('zwosocial://chat/1');
  expect(go('https://zwosocial.com/WhatsApp%20Chat%20-%20Ana.zip')).toBe('https://zwosocial.com/WhatsApp%20Chat%20-%20Ana.zip');
  expect(takeOpenedExport('file:///Inbox/WhatsApp%20Chat%20-%20Ana.webp')).toBe(false);
});

test('o que é partilhado abre o ecrã uma vez, ao iniciar ou com a app aberta', async () => {
  let shown = 0;
  shared = { files: [{ name: 'a.zip', uri: 'file:///a' }], text: null };
  startReceivingExports(() => shown++);
  await Bun.sleep(1);
  expect(shown).toBe(1);
  ring!();
  await Bun.sleep(1);
  expect(shown).toBe(1);
  shared = { files: [{ name: 'b.zip', uri: 'file:///b' }], text: null };
  ring!();
  await Bun.sleep(1);
  expect(shown).toBe(2);
  // Só texto, sem ficheiros: não há nada para importar.
  shared = { files: [], text: 'olá' };
  ring!();
  await Bun.sleep(1);
  expect(shown).toBe(2);
});
