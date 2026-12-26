import { useSyncExternalStore } from 'react';

import { onShared, takeShared } from '@/modules/shared-files';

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

/** A .zip can be stickers too (#586): what is inside says which. */
export function takeOpenedExport(url: string): boolean {
  if (!/^file:\/\/.*\.zip(\?.*)?$/i.test(url)) return false;
  const name = fileNameOf(url);
  if (!looksExported(name) && !holdsChatAt(url)) return false;
  setIncomingImport([{ name, uri: url }]);
  return true;
}

let stop: (() => void) | null = null;

/** Take what is shared with the app from now on, and what it was opened with. */
export function startReceivingExports(show: () => void): void {
  const take = async () => {
    const shared = await takeShared();
    if (!shared?.files.length) return;
    setIncomingImport(shared.files.map((f) => ({ name: f.name, uri: f.uri })));
    show();
  };
  stop?.();
  stop = onShared(() => void take());
  void take();
}
