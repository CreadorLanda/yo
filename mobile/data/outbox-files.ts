import { Directory, File, Paths } from 'expo-file-system';

/**
 * The files of queued media sends, kept in the app's own storage. The
 * picker, the camera and the recorder leave theirs in a cache the system may
 * empty, and a send that waits for the network can outlive that.
 */
const dir = () => new Directory(Paths.document, 'outbox-media');

/** Copy `uri` into the outbox folder and return the copy. Falls back to the
 * original when it cannot be copied, which only loses the durability. */
export function keepForOutbox(uri: string, id: string): string {
  try {
    if (!dir().exists) dir().create({ intermediates: true });
    const dot = uri.split('?')[0].lastIndexOf('.');
    const ext = dot > uri.lastIndexOf('/') ? uri.slice(dot, dot + 8).split('?')[0] : '';
    const target = new File(dir(), `${id}${ext}`);
    if (target.exists) target.delete();
    new File(uri).copy(target);
    return target.uri;
  } catch {
    return uri;
  }
}

/** Drop the copy once the message is on the server. Anything outside the
 * outbox folder (the fallback above) is not ours to delete. */
export function forgetOutboxFile(uri: string): void {
  try {
    if (!uri.startsWith(dir().uri)) return;
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    /* a leftover file is harmless */
  }
}
