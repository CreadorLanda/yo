import { expect, mock, test } from 'bun:test';

/** An iPhone after an update: the same files, in another folder. */
const HERE = 'file:///var/mobile/Containers/Data/Application/NEW/Documents/themes';
let there: string[] = [];
class File {
  uri: string;
  constructor(uri: string) {
    this.uri = uri;
  }
  delete() {
    there = there.filter((name) => !this.uri.endsWith(`/${name}`));
  }
}
class Directory {
  uri = `${HERE}/`;
  exists = true;
  list() {
    return there.map((name) => new File(`${HERE}/${name}`));
  }
}
mock.module('expo-file-system', () => ({ Directory, File, Paths: { document: '' } }));
const { imagesFoundAgain, pruneThemeImages } = await import('../data/theme-assets');

const old = 'file:///var/mobile/Containers/Data/Application/OLD/Documents/themes/a.jpg';

test('a photo that somebody chose is found again after an update', () => {
  const kept = JSON.stringify({ chat: { wallpaper: { imageUri: old, dim: 35 } }, other: { wallpaper: { color: '#fff' } } });
  expect(JSON.parse(imagesFoundAgain(kept))).toEqual({ chat: { wallpaper: { imageUri: `${HERE}/a.jpg`, dim: 35 } }, other: { wallpaper: { color: '#fff' } } });
  // Twice says the same, and what is not one of those photos stays as it was.
  expect(imagesFoundAgain(imagesFoundAgain(kept))).toBe(imagesFoundAgain(kept));
  const shelf = '{"cover":"file:///x/Documents/creations/ao.exemplo.themes/themes/b.jpg","web":"https://a.b/themes/c.jpg"}';
  expect(imagesFoundAgain(shelf)).toBe(shelf);
});

test('cleaning up leaves the photo that is in use, also when it is known by its old address', async () => {
  there = ['a.jpg', 'nobodys.jpg'];
  await pruneThemeImages([old]);
  expect(there).toEqual(['a.jpg']);
});
