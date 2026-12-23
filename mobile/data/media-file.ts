import { File, Paths } from 'expo-file-system';

/** Where a decrypted blob lives once fetched. `.web.ts` is the browser's. */
function localFile(id: string, ext: string): File {
  return new File(Paths.cache, 'media', `${id}${ext}`);
}

/** The local copy of a media object, or null when there is none. */
export function savedMedia(id: string, ext: string): string | null {
  const file = localFile(id, ext);
  return file.exists ? file.uri : null;
}

/** Keep the bytes and return the address to draw them from. */
export function saveMedia(id: string, ext: string, bytes: Uint8Array, _mime?: string): string {
  const file = localFile(id, ext);
  file.create({ intermediates: true, overwrite: true });
  file.write(bytes);
  return file.uri;
}
