import { Asset } from 'expo-asset';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { filterPackage, type FilterArt, type FilterCategory } from '@/data/creations/filter-package';
import type { Words } from '@/data/creations/model';
import { fromBase64 } from '@/data/creations/seal';
import { sendNamed } from '@/data/creations/send-named';
import { holdAccount } from '@/data/creations/sitting';
import { idFor } from '@/data/creations/theme-package';
import { bakeWear } from '@/data/lens/bake';
import { HOUSE_ART } from '@/data/lens/house-art';
import { markSent, type MadeHere } from '@/data/lens/made-here';

/** A filter that was made on this phone, sent to the gallery from it. */

const WIDE_MOST = 900;
const ICON = 256;

export type FilterWords = { name: string; about: Words; category: FilterCategory };

const read = (base64: string | undefined): Uint8Array => {
  const bytes = base64 ? fromBase64(base64.replace(/\s/g, '')) : null;
  if (!bytes?.length) throw new Error('no picture');
  return bytes;
};

/** Written again, and smaller: nothing goes with it of where or when it was taken. */
async function jpeg(uri: string): Promise<Uint8Array> {
  const whole = await ImageManipulator.manipulate(uri).renderAsync();
  const drawn = whole.width > WIDE_MOST ? await ImageManipulator.manipulate(whole).resize({ width: WIDE_MOST }).renderAsync() : whole;
  return read((await drawn.saveAsync({ base64: true, format: SaveFormat.JPEG, compress: 0.86 })).base64);
}

/** The middle of the picture with the filter on, square. */
async function iconOf(uri: string): Promise<Uint8Array> {
  const { width, height } = await ImageManipulator.manipulate(uri).renderAsync();
  const side = Math.min(width, height);
  const drawn = await ImageManipulator.manipulate(uri).crop({ originX: Math.round((width - side) / 2), originY: Math.round((height - side) * 0.36), width: side, height: side }).resize({ width: ICON, height: ICON }).renderAsync();
  return read((await drawn.saveAsync({ base64: true, format: SaveFormat.PNG })).base64);
}

/** `picture`: what it is shown on in the gallery, as it was before the filter. */
export async function publishFilter(made: MadeHere, handle: string, words: FilterWords, picture: string, onProgress: (done: number) => void): ReturnType<typeof sendNamed> {
  const held = holdAccount();
  const worn = await bakeWear(picture, { id: made.id, controls: [], seed: 0.4 });
  if (!worn) return { ok: false, why: 'wrong' };
  const grain = Asset.fromModule(HOUSE_ART['grain.png']);
  await grain.downloadAsync();
  const art: FilterArt = {
    icon: await iconOf(worn.uri),
    after: await jpeg(worn.uri),
    before: await jpeg(picture),
    grain: new Uint8Array(await (await fetch(grain.localUri ?? grain.uri)).arrayBuffer()),
  };
  const sent = await sendNamed(
    { held, of: made.id, before: made.sent ?? null, idOf: (again) => idFor('filtro', handle, words.name, again), files: (id, release) => filterPackage(made.develop, { ...words, id, release }, art) },
    onProgress,
  );
  if (sent.ok) markSent(made.id, { id: sent.id, release: sent.release });
  return sent;
}
