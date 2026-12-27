import { Directory, File, Paths } from 'expo-file-system';

import { uploadMedia } from '@/data/api/media';
import { extFromMime } from '@/data/media-ext';
import { saveMedia } from '@/data/media-file';
import { deleteTempFile, writeTempFile } from '@/data/file-bytes';

import { holdsChat, readSource, type ExportSource } from './source';
import type { Bytes } from './zip';

/**
 * The files of an export on the phone. `.web.ts` is the browser's.
 *
 * While its photos are being sealed and sent, the export stays in the app's own
 * folder, so that closing the app half way loses nothing. It goes as soon as
 * the last one is done.
 */
export type Picked = { name: string; uri: string; blob?: Blob };

const folder = (id?: string) => (id ? new Directory(Paths.document, 'imports', id) : new Directory(Paths.document, 'imports'));

function fileBytes(uri: string): Bytes {
  const file = new File(uri);
  return {
    size: file.size ?? 0,
    // Opened for each piece: a handle left open would keep the file from
    // being moved, and nothing here knows when the last piece was read.
    read(offset, length) {
      const h = file.open();
      try {
        h.offset = offset;
        return h.readBytes(length);
      } finally {
        h.close();
      }
    },
  };
}

export async function openPicked(picked: Picked[]): Promise<ExportSource> {
  return readSource(picked.map((p) => ({ name: p.name, bytes: fileBytes(p.uri) })));
}

/** Whether this file is a conversation, looking only at what is in the archive. */
export function holdsChatAt(uri: string): boolean {
  try {
    return holdsChat(fileBytes(uri));
  } catch {
    return false;
  }
}

/** Keep the export until everything in it was read. The picker's copy is moved, not doubled. */
export async function keepSource(id: string, picked: Picked[]): Promise<void> {
  const dir = folder(id);
  dir.create({ intermediates: true, idempotent: true });
  picked.forEach((p, i) => {
    const to = new File(dir, `${i}-${encodeURIComponent(p.name).slice(0, 180)}`);
    if (to.exists) to.delete();
    try {
      new File(p.uri).move(to);
    } catch {
      new File(p.uri).copy(to);
    }
  });
}

/** Null when there is none. A folder that cannot be read now throws: it is asked again later. */
export async function openKept(id: string): Promise<ExportSource | null> {
  const dir = folder(id);
  if (!dir.exists) return null;
  const given = dir
    .list()
    .filter((f): f is File => f instanceof File)
    .map((f) => ({ name: safeDecode(f.name.replace(/^\d+-/, '')), bytes: fileBytes(f.uri) }));
  return given.length ? readSource(given) : null;
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/** The export itself goes; what is only on this phone (`saveHere`) stays. */
export async function dropSource(id: string): Promise<void> {
  try {
    const dir = folder(id);
    if (!dir.exists) return;
    for (const f of dir.list()) if (f instanceof File) f.delete();
    if (!dir.list().length) dir.delete();
  } catch {
    /* the next clean-up takes it */
  }
}

/** Everything of one import, or of all of them. */
export async function dropFiles(id?: string): Promise<void> {
  try {
    const dir = folder(id);
    if (dir.exists) dir.delete();
  } catch {
    /* nothing there */
  }
}

/** A file that stays on this phone only. */
export async function saveHere(id: string, name: string, bytes: Uint8Array, _mime: string): Promise<string> {
  const dir = new Directory(folder(id), 'files');
  dir.create({ intermediates: true, idempotent: true });
  const file = new File(dir, encodeURIComponent(name).slice(0, 180));
  file.create({ overwrite: true });
  file.write(bytes);
  return file.uri;
}

/** Send bytes this phone already sealed; the answer is where they are. */
export async function uploadSealed(cipher: Uint8Array): Promise<string> {
  const tmp = await writeTempFile('import.bin', cipher);
  try {
    return (await uploadMedia({ uri: tmp, name: 'file.bin', mimeType: 'application/octet-stream' })).id;
  } finally {
    deleteTempFile(tmp);
  }
}

/** Put the open file where the chat looks first, so it is not downloaded again. */
export function rememberOpened(mediaId: string, bytes: Uint8Array, mime: string): void {
  try {
    saveMedia(mediaId, extFromMime(mime), bytes, mime);
  } catch {
    /* it can be fetched when it is looked at */
  }
}
