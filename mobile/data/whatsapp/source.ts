import { strFromU8 } from 'fflate';

import { looksExported, plainName, titleFromFile } from './parse';
import { listZip, readEntry, type Bytes, type ZipEntry } from './zip';

/**
 * An export as it comes: one archive with the text and the files, the text
 * alone, or the text and the files each on its own, which is how some Androids
 * share it.
 */
export type SourceFile = { name: string; size: number; read(): Uint8Array | null };

export type ExportSource = {
  text: string;
  /** Who the conversation is with, when a file name says so. */
  title: string | null;
  files: Map<string, SourceFile>;
};

export class NotAnExport extends Error {
  constructor() {
    super('not_an_export');
  }
}

/** Far above what forty thousand messages take. */
const MAX_TEXT = 96 << 20;
/** The server's own limit on a file, less what sealing adds. */
export const MAX_FILE = 24 << 20;

const isText = (name: string) => /\.txt$/i.test(name) && !name.startsWith('.');

/** Which of several text files is the conversation. */
function pickChat<T extends { name: string }>(list: T[]): T | undefined {
  const texts = list.filter((e) => isText(plainName(e.name)));
  return (
    texts.find((e) => plainName(e.name).toLowerCase() === '_chat.txt') ??
    texts.find((e) => looksExported(e.name)) ??
    // Someone may have renamed it; with two, there is no telling which.
    (texts.length === 1 ? texts[0] : undefined)
  );
}

function decodeText(b: Uint8Array): string {
  return strFromU8(b).replace(/^\ufeff/, '');
}

export function readSource(given: { name: string; bytes: Bytes }[]): ExportSource {
  const archive = given.find((g) => isZip(g.bytes));
  if (archive) {
    let list: ZipEntry[];
    try {
      list = listZip(archive.bytes);
    } catch {
      throw new NotAnExport();
    }
    const chat = pickChat(list);
    const text = chat && readEntry(archive.bytes, chat, MAX_TEXT);
    if (!chat || !text) throw new NotAnExport();
    const files = new Map<string, SourceFile>();
    for (const e of list) {
      if (e === chat) continue;
      const name = plainName(e.name);
      files.set(name, { name, size: e.size, read: () => readEntry(archive.bytes, e, MAX_FILE) });
    }
    return { text: decodeText(text), title: titleFromFile(chat.name) ?? titleFromFile(archive.name), files };
  }

  const chat = pickChat(given);
  if (!chat || chat.bytes.size > MAX_TEXT) throw new NotAnExport();
  const files = new Map<string, SourceFile>();
  for (const g of given) {
    if (g === chat) continue;
    const name = plainName(g.name);
    files.set(name, {
      name,
      size: g.bytes.size,
      read: () => (g.bytes.size > MAX_FILE ? null : g.bytes.read(0, g.bytes.size)),
    });
  }
  return { text: decodeText(chat.bytes.read(0, chat.bytes.size)), title: titleFromFile(chat.name), files };
}

export function isZip(b: Bytes): boolean {
  const h = b.read(0, 4);
  return h.length === 4 && h[0] === 0x50 && h[1] === 0x4b && (h[2] === 3 || h[2] === 5);
}

/** Whether an archive holds a WhatsApp conversation, for telling one from a sticker pack. */
export function holdsChat(b: Bytes): boolean {
  try {
    return isZip(b) && !!pickChat(listZip(b));
  } catch {
    return false;
  }
}
