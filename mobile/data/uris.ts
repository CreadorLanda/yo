/** A file of this phone, by its address: ours, or one that another app lends. */
const LOCAL = /^(file|content|ph|assets-library):\/\//;

/** The files that something names, wherever in it they are, each once. */
export function localFiles(what: unknown, found: Set<string> = new Set()): string[] {
  if (typeof what === 'string') {
    if (LOCAL.test(what)) found.add(what);
  } else if (what && typeof what === 'object') {
    for (const v of Object.values(what)) localFiles(v, found);
  }
  return [...found];
}

/** The same thing with other files in the place of those. */
export function withFiles<T>(what: T, moved: (uri: string) => string): T {
  if (typeof what === 'string') return (LOCAL.test(what) ? moved(what) : what) as T;
  if (Array.isArray(what)) return what.map((v) => withFiles(v, moved)) as T;
  if (!what || typeof what !== 'object') return what;
  return Object.fromEntries(Object.entries(what).map(([k, v]) => [k, withFiles(v, moved)])) as T;
}
