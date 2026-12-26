import { File, Paths } from 'expo-file-system';

/**
 * What a filter of somebody else did to this phone. A card has bugs of its own,
 * and one of them can close the app before anything can be said, so the name of
 * the filter is written down before it is worn, and taken away once it has been
 * worn for a while. A name that is still there when the app opens is one that
 * closed it.
 */
const file = (name: string) => new File(Paths.document, name);
const NOW = 'lens-trying';
const KNOWN = 'lens-closed.json';
/** Once may have been a coincidence. */
const ENOUGH = 2;

let closed: Record<string, number> | null = null;

function read(): Record<string, number> {
  if (closed) return closed;
  closed = {};
  try {
    const known = file(KNOWN);
    if (known.exists) closed = JSON.parse(known.textSync()) as Record<string, number>;
    const now = file(NOW);
    if (now.exists) {
      const name = now.textSync();
      closed[name] = (closed[name] ?? 0) + 1;
      now.delete();
      write();
    }
  } catch {
    /* It is a precaution, and the camera does not wait for it. */
  }
  return closed;
}

function write(): void {
  try {
    file(KNOWN).write(JSON.stringify(closed ?? {}));
  } catch {
    /* as above */
  }
}

/** Whether it closed the app the last times it was worn. `name`: with its version, since the next one may be right. */
export const closedApp = (name: string): boolean => (read()[name] ?? 0) >= ENOUGH;

/** It is about to be worn. The answer is for when it has been worn for a while. */
export function tryOn(name: string): () => void {
  read();
  try {
    // At once, and not when the phone finds the time: what may come next waits for nothing.
    file(NOW).write(name);
  } catch {
    return () => {};
  }
  return () => {
    try {
      const now = file(NOW);
      if (now.exists && now.textSync() === name) now.delete();
      if (closed?.[name]) {
        delete closed[name];
        write();
      }
    } catch {
      /* as above */
    }
  };
}

/** Somebody wants to try it all the same. */
export function forgive(name: string): void {
  delete read()[name];
  write();
}
