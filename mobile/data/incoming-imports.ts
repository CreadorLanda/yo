import { useSyncExternalStore } from 'react';

import { fileNameOf } from './incoming-sticker-files';
import { holdsChatAt, type Picked } from './whatsapp/files';
import { looksExported } from './whatsapp/parse';

/**
 * An export the system handed to the app, waiting for the import screen (#771):
 * chosen in WhatsApp's own list of apps on Android, or opened with Zwo on an
 * iPhone.
 */
let waiting: Picked[] | null = null;
const listeners = new Set<() => void>();

export function setIncomingImport(files: Picked[] | null): void {
  waiting = files;
  listeners.forEach((l) => l());
}

export function useIncomingImport(): Picked[] | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => waiting,
    () => waiting,
  );
}

export const importWaits = () => waiting !== null;

const isZip = (name: string) => /\.zip(\?.*)?$/i.test(name);

/** A .zip can be anything: what is inside says whether it is a conversation. */
export function takeOpenedExport(url: string): boolean {
  if (!/^file:\/\//i.test(url) || !isZip(url)) return false;
  const name = fileNameOf(url);
  if (!looksExported(name) && !holdsChatAt(url)) return false;
  setIncomingImport([{ name, uri: url }]);
  return true;
}

/**
 * Whether what another app shared is an exported conversation, and not
 * something to send to somebody. On Android it can be the text and each of its
 * files, all together.
 */
export function takeSharedExport(files: Picked[]): boolean {
  if (!files.some((f) => looksExported(f.name) || (isZip(f.name) && holdsChatAt(f.uri)))) return false;
  setIncomingImport(files.map(({ name, uri }) => ({ name, uri })));
  return true;
}
