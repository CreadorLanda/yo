/** The same as `trying.ts`: a page that a filter hangs is closed by the person, and says nothing. */
const NOW = 'zwo.lens.trying';
const KNOWN = 'zwo.lens.closed';
const ENOUGH = 2;

let closed: Record<string, number> | null = null;

function read(): Record<string, number> {
  if (closed) return closed;
  closed = {};
  try {
    closed = JSON.parse(localStorage.getItem(KNOWN) ?? '{}') as Record<string, number>;
    const name = localStorage.getItem(NOW);
    if (name) {
      closed[name] = (closed[name] ?? 0) + 1;
      localStorage.removeItem(NOW);
      write();
    }
  } catch {
    /* A browser may keep nothing. */
  }
  return closed;
}

function write(): void {
  try {
    localStorage.setItem(KNOWN, JSON.stringify(closed ?? {}));
  } catch {
    /* as above */
  }
}

export const closedApp = (name: string): boolean => (read()[name] ?? 0) >= ENOUGH;

export function tryOn(name: string): () => void {
  read();
  try {
    localStorage.setItem(NOW, name);
  } catch {
    return () => {};
  }
  return () => {
    if (localStorage.getItem(NOW) === name) localStorage.removeItem(NOW);
    if (!closed?.[name]) return;
    delete closed[name];
    write();
  };
}

export function forgive(name: string): void {
  delete read()[name];
  write();
}
