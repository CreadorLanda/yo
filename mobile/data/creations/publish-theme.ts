import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { readNote, writeNote } from '@/data/creations/notes';
import { isCreationId, isRaw, RELEASE, type Words } from '@/data/creations/model';
import { fromBase64 } from '@/data/creations/seal';
import { sendNamed } from '@/data/creations/send-named';
import { holdAccount } from '@/data/creations/sitting';
import { picturesOf, themeId, themePackage, type ThemeCategory, type ThemePictures } from '@/data/creations/theme-package';
import type { ThemePack } from '@/data/theme-model';
import { getPackById, markThemePublished } from '@/data/theme-store';

/** A theme of the editor, sent to the gallery from the phone it was made on. */

/** Tall enough for the whole screen of a phone, and no more than that. */
const TALL_MOST = 1920;
const ICON_MOST = 256;

const place = (theme: string) => `sent:${theme}`;
/** What a theme of this phone is called in the gallery, and the last version of it that went. */
export function sentTheme(theme: string): { id: string; release: string } | null {
  const it = readNote(place(theme));
  return isRaw(it) && isCreationId(it.id) && typeof it.release === 'string' && RELEASE.test(it.release) ? { id: it.id, release: it.release } : null;
}

const read = (base64: string | undefined): Uint8Array => {
  const bytes = base64 ? fromBase64(base64.replace(/\s/g, '')) : null;
  if (!bytes?.length) throw new Error('no picture');
  return bytes;
};

/** A picture of the phone, no larger than it has to be, and with nothing in it of where or when it was taken. */
async function pictureFor(uri: string, photo: boolean): Promise<Uint8Array> {
  const whole = await ImageManipulator.manipulate(uri).renderAsync();
  const most = photo ? TALL_MOST : ICON_MOST;
  const drawn = whole.height > most ? await ImageManipulator.manipulate(whole).resize({ height: most }).renderAsync() : whole;
  const { base64 } = await drawn.saveAsync({ base64: true, format: photo ? SaveFormat.JPEG : SaveFormat.PNG, compress: photo ? 0.82 : 1 });
  return read(base64);
}

export type ThemeWords = { name: string; about: Words; category: ThemeCategory };

/** What is sent of a theme. The editor changes the pack that it has, also while it goes. */
const lookOf = (pack: ThemePack | undefined) => pack && JSON.stringify([pack.tokens, pack.chat, pack.layout, pack.icons, pack.customCss, pack.swatches]);

/** `drawn`: the icon and the pictures of its page, as they were on the glass, in base64. */
export async function publishTheme(theme: ThemePack, handle: string, words: ThemeWords, drawn: { icon: string; screens: readonly string[] }, onProgress: (done: number) => void): ReturnType<typeof sendNamed> {
  const held = holdAccount();
  const pack = JSON.parse(JSON.stringify(theme)) as ThemePack;
  const pictures: ThemePictures = {};
  for (const [use, uri] of Object.entries(picturesOf(pack)) as [keyof ThemePictures, string][]) pictures[use] = await pictureFor(uri, use === 'light' || use === 'dark');
  const art = { icon: read(drawn.icon), screens: drawn.screens.map(read), pictures };
  const sent = await sendNamed(
    { held, of: pack.id, before: sentTheme(pack.id), idOf: (again) => themeId(handle, words.name, again), files: (id, release) => themePackage(pack, { ...words, id, release }, art) },
    onProgress,
  );
  if (sent.ok) {
    writeNote(place(pack.id), { id: sent.id, release: sent.release });
    if (lookOf(getPackById(pack.id)) === lookOf(pack)) markThemePublished(pack.id);
  }
  return sent;
}
