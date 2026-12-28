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

/**
 * Where a file kept here is now. An iPhone gives the app another folder with each
 * new version, and the address written down with the message is of the old one: it
 * is found again by its name (#814).
 */
export function whereNow(uri: string): string {
  try {
    const name = uri.match(/\/outbox-media\/([^/?#]+)$/)?.[1];
    if (!name || uri.startsWith(dir().uri)) return uri;
    const here = new File(dir(), decodeURIComponent(name));
    return here.exists ? here.uri : uri;
  } catch {
    return uri;
  }
}

/** Surely not there. What cannot be asked, as of a file of another app, is for whoever reads it to find out. */
export function isGone(uri: string): boolean {
  try {
    return uri.startsWith('file://') && !new File(uri).exists;
  } catch {
    return false;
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
