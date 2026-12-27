import { beforeEach, expect, mock, test } from 'bun:test';

/** A file the system opens the app with: a conversation, stickers, or neither (#771, #586). */
let holds = false;
let opened: string[] = [];
let shared: { files: { name: string; uri: string }[]; text: string | null } | null = null;
let ring: (() => void) | null = null;
mock.module('react-native', () => ({ Keyboard: { dismiss() {} }, Platform: { OS: 'ios' } }));
mock.module('@/data/whatsapp/files', () => ({ holdsChatAt: (uri: string) => (opened.push(uri), holds) }));
mock.module('@/modules/shared-files', () => ({
  takeShared: async () => {
    const s = shared;
    shared = null;
    return s;
  },
  onShared: (fn: () => void) => ((ring = fn), () => void (ring = null)),
}));

mock.module('expo-file-system', () => {
  class Nowhere {
    uri = 'file:///nowhere';
    exists = false;
    size = 0;
    create() {}
    move() {}
    delete() {}
  }
  return { File: Nowhere, Directory: Nowhere, Paths: { cache: 'file:///cache' } };
});

const { redirectSystemPath } = await import('../app/+native-intent');
const { importWaits, setIncomingImport, takeOpenedExport } = await import('@/data/incoming-imports');
const { finishShare, startReceivingShares } = await import('@/data/incoming-share');
const { takeIncomingStickerFiles } = await import('@/data/incoming-sticker-files');
const go = (path: string, initial = false) => redirectSystemPath({ path, initial });

beforeEach(() => {
  holds = false;
  opened = [];
  takeIncomingStickerFiles();
  finishShare();
  setIncomingImport(null);
});

test('uma conversa vai para o ecrã de importar, pelo nome ou pelo que traz', () => {
  expect(go('file:///Inbox/WhatsApp%20Chat%20-%20Ana.zip')).toBe('/whatsapp-import');
  expect(opened).toEqual([]);
  holds = true;
  expect(go('file:///Inbox/ana.zip')).toBe('/whatsapp-import');
});

test('a app que abre com uma conversa mostra-a depois da lista, que limpa o que abriu antes dela', async () => {
  expect(go('file:///Inbox/WhatsApp%20Chat%20-%20Ana.zip', true)).toBe('/');
  const shown: string[] = [];
  startReceivingShares(() => shown.push('partilhar'), () => shown.push('nada'), () => shown.push('importar'));
  await Bun.sleep(1);
  expect(shown).toEqual(['importar']);
});

test('as figurinhas continuam a ir para as figurinhas, um .zip qualquer pergunta para onde vai, e o resto passa', () => {
  expect(go('file:///Inbox/gatos.wastickers')).toBe('/stickers');
  expect(takeIncomingStickerFiles().map((f) => f.name)).toEqual(['gatos.wastickers']);
  expect(go('file:///Inbox/fotos.zip')).toBe('');
  expect(importWaits()).toBe(false);
  expect(go('zwosocial://chat/1')).toBe('zwosocial://chat/1');
  expect(go('https://zwosocial.com/WhatsApp%20Chat%20-%20Ana.zip')).toBe('https://zwosocial.com/WhatsApp%20Chat%20-%20Ana.zip');
  expect(takeOpenedExport('file:///Inbox/WhatsApp%20Chat%20-%20Ana.webp')).toBe(false);
});

test('Android: o que é partilhado abre o ecrã certo, ao iniciar ou com a app aberta', async () => {
  const shown: string[] = [];
  const opened = () => shown.splice(0).join(' ');
  const share = async (...names: string[]) => {
    shared = { files: names.map((name) => ({ name, uri: `file:///${name}` })), text: null };
    ring?.();
    await Bun.sleep(1);
  };
  shared = { files: [{ name: 'WhatsApp Chat with Ana.zip', uri: 'file:///a' }], text: null };
  startReceivingShares(() => shown.push('partilhar'), () => shown.push('nada'), () => shown.push('importar'));
  await Bun.sleep(1);
  expect([opened(), importWaits()]).toEqual(['importar', true]);

  // Com a app aberta, o ecrã que pergunta para onde vai já está à vista: é ele que dá lugar ao outro.
  setIncomingImport(null);
  await share('WhatsApp Chat with Ana.txt', 'IMG-1.jpg');
  expect([opened(), importWaits()]).toEqual(['partilhar', true]);

  setIncomingImport(null);
  await share('WhatsApp Image 2026-12-26.jpg');
  expect([opened(), importWaits()]).toEqual(['partilhar', false]);

  holds = true;
  await share('ana.zip');
  expect([opened(), importWaits()]).toEqual(['partilhar', true]);
});
