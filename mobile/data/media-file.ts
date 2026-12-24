import { File, Paths } from 'expo-file-system';

import { extFromBytes, MEDIA_EXTS } from './media-ext';

/** Where a decrypted blob lives once fetched. `.web.ts` is the browser's. */
function localFile(id: string, ext: string): File {
  return new File(Paths.cache, 'media', `${id}${ext}`);
}

/**
 * The local copy of a media object, or null when there is none. `ext` is a
 * guess from whoever asks: the copy is named after its content, so the other
 * names are tried too.
 */
export function savedMedia(id: string, ext: string): string | null {
  const guess = localFile(id, ext);
  if (ext !== '.bin' && guess.exists) return guess.uri;
  for (const other of MEDIA_EXTS) {
    if (other === ext) continue;
    const file = localFile(id, other);
    if (file.exists) return file.uri;
  }
  const bin = localFile(id, '.bin');
  if (!bin.exists) return null;
  // Kept without a type by an older version: name it now, or it never plays on an iPhone.
  try {
    const handle = bin.open();
    let known: string | null;
    try {
      known = extFromBytes((at, n) => {
        handle.offset = at;
        return handle.readBytes(n);
      });
    } finally {
      handle.close();
    }
    if (known) bin.rename(`${id}${known}`);
  } catch {
    /* the copy is still there under its old name */
  }
  return bin.uri;
}

/** Keep the bytes and return the address to draw them from. */
export function saveMedia(id: string, ext: string, bytes: Uint8Array, _mime?: string): string {
  const file = localFile(id, ext);
  file.create({ intermediates: true, overwrite: true });
  file.write(bytes);
  return file.uri;
}
