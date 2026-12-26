import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { ApiError } from '@/data/api/client';
import { getMine } from '@/data/api/creators';
import { readNote, writeNote } from '@/data/creations/notes';
import { isCreationId, isRaw, RELEASE, type Words } from '@/data/creations/model';
import { fromBase64 } from '@/data/creations/seal';
import { sendPackage, type SentPackage } from '@/data/creations/send-package';
import { holdAccount } from '@/data/creations/sitting';
import { picturesOf, releaseAfter, themeId, themePackage, type ThemeCategory, type ThemePictures } from '@/data/creations/theme-package';
import type { ThemePack } from '@/data/theme-model';
import { getPackById, markThemePublished } from '@/data/theme-store';

/** A theme of the editor, sent to the gallery from the phone it was made on. */

/** Tall enough for the whole screen of a phone, and no more than that. */
const TALL_MOST = 1920;
const ICON_MOST = 256;
const TRIES = 4;
const NAMES_MOST = 30;

const place = (theme: string) => `sent:${theme}`;
type Named = { id: string; /** The last one that went. */ release: string | null };
function named(theme: string): Named | null {
  const it = readNote(place(theme));
  if (!isRaw(it) || !isCreationId(it.id)) return null;
  return { id: it.id, release: typeof it.release === 'string' && RELEASE.test(it.release) ? it.release : null };
}
/** What a theme of this phone is called in the gallery, and the last version of it that went. */
export function sentTheme(theme: string): { id: string; release: string } | null {
  const it = named(theme);
  return it?.release ? { id: it.id, release: it.release } : null;
}

/** A name of this creator that nothing of theirs has yet: alike names of two themes would make them one, and the second would take the place of the first. */
async function freeName(handle: string, name: string): Promise<{ id: string } | { why: 'away' | 'taken' | 'wrong' }> {
  for (let again = 0; again < NAMES_MOST; again++) {
    const id = themeId(handle, name, again);
    if (!id) return { why: 'wrong' };
    try {
      await getMine(id);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return { id };
      return { why: e instanceof ApiError && e.status < 500 ? 'wrong' : 'away' };
    }
  }
  return { why: 'taken' };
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
export async function publishTheme(theme: ThemePack, handle: string, words: ThemeWords, drawn: { icon: string; screens: readonly string[] }, onProgress: (done: number) => void): Promise<SentPackage & { id?: string }> {
  const held = holdAccount();
  const pack = JSON.parse(JSON.stringify(theme)) as ThemePack;
  const pictures: ThemePictures = {};
  for (const [use, uri] of Object.entries(picturesOf(pack)) as [keyof ThemePictures, string][]) pictures[use] = await pictureFor(uri, use === 'light' || use === 'dark');
  const art = { icon: read(drawn.icon), screens: drawn.screens.map(read), pictures };
  const before = named(pack.id);
  let release = releaseAfter(before?.release);
  let id = before?.id;
  for (let again = 0; again < TRIES; again++) {
    if (!id) {
      const free = await freeName(handle, words.name);
      if (held.aborted) return { ok: false, why: 'away' };
      if ('why' in free) return { ok: false, why: free.why };
      id = free.id;
    }
    // Written down before it goes: if the answer is lost on the way, the next try is of the same one and not of another.
    writeNote(place(pack.id), { id, release: before?.release ?? null });
    const sent = await sendPackage(themePackage(pack, { ...words, id, release }, art), { onProgress });
    if (held.aborted) return { ok: false, why: 'away' };
    if (sent.ok) {
      writeNote(place(pack.id), { id, release });
      if (lookOf(getPackById(pack.id)) === lookOf(pack)) markThemePublished(pack.id);
      return { ...sent, id };
    }
    if (sent.why === 'low' && sent.last) release = releaseAfter(sent.last);
    else if (sent.why === 'taken' && !before?.release) id = undefined;
    else {
      // Nothing of it stayed there, and its name can change with what they write next.
      if (sent.why !== 'away' && !before) writeNote(place(pack.id), null);
      return sent;
    }
  }
  return { ok: false, why: 'taken' };
}
