import { Directory, File, Paths } from 'expo-file-system';

/**
 * A picture that was made here, a table of colours, as an address that whatever
 * draws can open. In the cache: it can be made again from what it was made of.
 */
export function keepPicture(name: string, bytes: () => Uint8Array): string {
  const folder = new Directory(Paths.cache, 'lens');
  if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
  const file = new File(folder, name);
  if (!file.exists) {
    file.create();
    file.write(bytes());
  }
  return file.uri;
}
