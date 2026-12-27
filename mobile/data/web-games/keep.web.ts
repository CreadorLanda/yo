/** The same as `keep.ts`, for a browser, which has no folders. */
const PREFIX = 'web-games:';

export function readKept(name: string): string | null {
  try {
    return localStorage.getItem(PREFIX + name);
  } catch {
    return null;
  }
}

export function keep(name: string, text: string): void {
  try {
    localStorage.setItem(PREFIX + name, text);
  } catch {
    /* nowhere to keep it */
  }
}

export function wipeKept(): void {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(PREFIX)) localStorage.removeItem(key);
  } catch {
    /* there was nothing */
  }
}
