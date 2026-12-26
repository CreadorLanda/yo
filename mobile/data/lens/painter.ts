import { ImageFormat, Skia, type SkImage, type SkShader } from '@shopify/react-native-skia';
import { File, Paths } from 'expo-file-system';

import { makeLens, type Lens, type Size } from '@/data/lens/draw';
import { skiaTools } from '@/data/lens/kit-skia';
import { placed } from '@/data/lens/look';
import { isFine, tryOn } from '@/data/lens/trying';
import { nameOf, type Made } from '@/data/lens/wardrobe';
import { asJpeg } from '@/data/photo-file';

/**
 * Stills with a filter on, drawn by JavaScript: the small pictures of the row of
 * filters, and a photo on a phone where our module does not run. It is the same
 * program as everywhere else.
 */
const kit = skiaTools(Skia);

/** A photo that is open. It has to be let go of: a phone does not know how much of it there is. */
export type OpenPhoto = Size & { image: SkImage; cut: Map<string, SkImage>; drop: () => void };

export type How = { controls: readonly number[]; seed: number };

/** `most`: of its longer side. The system opens it, whatever kind it is, and turns it the right way up. */
export async function openPhoto(uri: string, most: number): Promise<OpenPhoto | null> {
  const small = await asJpeg(uri, most);
  const image = await kit.open(small.uri);
  if (!image) return null;
  const cut = new Map<string, SkImage>();
  return {
    image,
    cut,
    width: image.width(),
    height: image.height(),
    drop() {
      cut.forEach((i) => i.dispose());
      image.dispose();
    },
  };
}

/** The filters that were drawn with lately. */
const lenses = new Map<Made, Promise<Lens<SkImage, SkShader>>>();
const LENSES_MOST = 8;

function lensOf(made: Made): Promise<Lens<SkImage, SkShader>> {
  const had = lenses.get(made);
  if (had) return had;
  const lens = (async () => {
    const pictures = await Promise.all(made.files.map(kit.open));
    if (pictures.some((p) => !p)) throw new Error('a picture of a filter does not open');
    return makeLens(kit, made.program, pictures as SkImage[]);
  })();
  lenses.set(made, lens);
  lens.catch(() => lenses.delete(made));
  if (lenses.size > LENSES_MOST) {
    const [oldest, its] = lenses.entries().next().value!;
    lenses.delete(oldest);
    // Whoever asked for it a moment ago may still be drawing.
    setTimeout(() => void its.then((l) => l.drop()).catch(() => {}), 1000);
  }
  return lens;
}

/** The middle of the photo, in this shape. Kept, since each filter of the row is drawn on the same one. */
function cutTo(photo: OpenPhoto, { width, height }: Size): SkImage {
  const name = `${width}x${height}`;
  const had = photo.cut.get(name);
  if (had) return had;
  const by = Math.max(width / photo.width, height / photo.height);
  const image = kit.flat(kit.look(photo.image, { tile: 'clamp', small: by < 1, place: { sx: by, sy: by, x: (width - photo.width * by) / 2, y: (height - photo.height * by) / 2 } }), { width, height });
  photo.cut.set(name, image);
  return image;
}

/** One of somebody else is written down first, until it has shown that it goes well here (data/lens/ledger.ts). */
async function draw(frame: SkImage, made: Made | null, how: How, size: Size): Promise<SkImage> {
  const name = made?.look.by ? nameOf(made.look) : null;
  const trial = name && !isFine(name) ? tryOn(name) : null;
  try {
    return await drawOn(frame, made, how, size);
  } finally {
    trial?.over();
  }
}

async function drawOn(frame: SkImage, made: Made | null, how: How, size: Size): Promise<SkImage> {
  if (!made) return kit.flat(kit.look(frame, { tile: 'clamp', small: false }), size);
  const lens = await lensOf(made);
  let out: SkImage | null = null;
  lens.draw(frame, { ...size, time: 0, seed: how.seed, touch: null, controls: placed(made.controls, how.controls) }, (shader) => {
    out = kit.flat(shader, size);
  });
  return out!;
}

/** The same as a picture that Skia holds. Whoever asked for it lets go of it. */
export const drawnImage = (photo: OpenPhoto, made: Made | null, how: How, { width, height }: Size): Promise<SkImage> => draw(cutTo(photo, { width, height }), made, how, { width, height });

/** The address of a small picture of it with a filter on, or with none. */
export async function drawn(photo: OpenPhoto, made: Made | null, how: How, size: Size): Promise<string> {
  const image = await drawnImage(photo, made, how, size);
  const text = image.encodeToBase64(ImageFormat.JPEG, 86);
  image.dispose();
  return `data:image/jpeg;base64,${text}`;
}

/** Of the longer side of a photo that is written, as our module has it. */
const PAINTED_LONG = 4096;

/** The whole photo, written to a file. */
export async function painted(uri: string, made: Made, how: How, quality = 92): Promise<{ uri: string; width: number; height: number }> {
  const photo = await openPhoto(uri, PAINTED_LONG);
  if (!photo) throw new Error('the photo does not open');
  try {
    const image = await draw(photo.image, made, how, photo);
    const bytes = image.encodeToBytes(ImageFormat.JPEG, quality);
    image.dispose();
    const file = new File(Paths.cache, `lens-${Date.now()}-${Math.round(Math.random() * 1e6)}.jpg`);
    file.create({ overwrite: true });
    file.write(bytes);
    return { uri: file.uri, width: photo.width, height: photo.height };
  } finally {
    photo.drop();
  }
}
