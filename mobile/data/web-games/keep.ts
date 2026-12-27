import { Directory, File, Paths } from 'expo-file-system';

/**
 * Small texts of the web games, in files of the app's own: the last list of
 * them, and what each one asked to keep for each account. A phone that cannot
 * write plays all the same, and forgets.
 */
const folder = () => new Directory(Paths.document, 'web-games');

export function readKept(name: string): string | null {
  try {
    const file = new File(folder(), `${name}.json`);
    return file.exists ? file.textSync() : null;
  } catch {
    return null;
  }
}

export function keep(name: string, text: string): void {
  try {
    const dir = folder();
    if (!dir.exists) dir.create({ intermediates: true });
    const file = new File(dir, `${name}.json`);
    file.create({ overwrite: true });
    file.write(text);
  } catch {
    /* nowhere to keep it */
  }
}

/** Everyone's: by the time a session is over nobody may be signed in to say whose they were. */
export function wipeKept(): void {
  try {
    const dir = folder();
    if (dir.exists) dir.delete();
  } catch {
    /* there was nothing */
  }
}
