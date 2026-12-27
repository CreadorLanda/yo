import type { Image, Shader } from 'canvaskit-wasm';

import { canvasKit } from '@/data/lens/canvas-kit';
import { makeLens, type Lens, type Size } from '@/data/lens/draw';
import { canvasTools, type CanvasTools } from '@/data/lens/kit-canvas';
import { placed } from '@/data/lens/look';
import { isFine, tryOn } from '@/data/lens/trying';
import { nameOf, type Made } from '@/data/lens/wardrobe';

/** The same as `painter.ts`, with the Skia of the browser. */
export type OpenPhoto = Size & { image: Image; cut: Map<string, Image>; drop: () => void };
export type How = { controls: readonly number[]; seed: number };

let tools: Promise<CanvasTools> | null = null;
const kitNow = (): Promise<CanvasTools> => {
  tools ??= canvasKit().then((ck) => {
    // One card for all the stills of the page. Without one, the processor draws them.
    const handle = typeof OffscreenCanvas === 'undefined' ? 0 : ck.GetWebGLContext(new OffscreenCanvas(1, 1));
    return canvasTools(ck, handle ? ck.MakeWebGLContext(handle) : null);
  });
  tools.catch(() => (tools = null));
  return tools;
};

/** Points of a picture that the browser opened, which knows more kinds than Skia does and turns them the right way up. */
async function pointsOf(uri: string, most: number): Promise<ImageData> {
  const blob = await (await fetch(uri)).blob();
  const seen = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  const by = most > 0 ? Math.min(1, most / Math.max(seen.width, seen.height)) : 1;
  const [width, height] = [Math.max(1, Math.round(seen.width * by)), Math.max(1, Math.round(seen.height * by))];
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const pen = canvas.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' })!;
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(seen, 0, 0, width, height);
  seen.close();
  return pen.getImageData(0, 0, width, height);
}

export async function openPhoto(uri: string, most: number): Promise<OpenPhoto | null> {
  const [ck, kit] = await Promise.all([canvasKit(), kitNow()]);
  const { data, width, height } = await pointsOf(uri, most);
  const image = ck.MakeImage({ width, height, colorType: ck.ColorType.RGBA_8888, alphaType: ck.AlphaType.Unpremul, colorSpace: ck.ColorSpace.SRGB }, data, width * 4);
  if (!image) return null;
  const cut = new Map<string, Image>();
  return {
    image, cut, width, height,
    drop() {
      cut.forEach(kit.drop);
      kit.drop(image);
    },
  };
}

const lenses = new Map<Made, Promise<Lens<Image, Shader>>>();
const LENSES_MOST = 12;

async function lensOf(made: Made): Promise<Lens<Image, Shader>> {
  const had = lenses.get(made);
  if (had) return had;
  const lens = (async () => {
    const kit = await kitNow();
    const pictures = await Promise.all(made.files.map(async (f) => kit.open(new Uint8Array(await (await fetch(f)).arrayBuffer()))));
    if (pictures.some((p) => !p)) throw new Error('a picture of a filter does not open');
    return makeLens(kit, made.program, pictures as Image[]);
  })();
  lenses.set(made, lens);
  lens.catch(() => lenses.delete(made));
  if (lenses.size > LENSES_MOST) {
    const [oldest, its] = lenses.entries().next().value!;
    lenses.delete(oldest);
    setTimeout(() => void its.then((l) => l.drop()).catch(() => {}), 1000);
  }
  return lens;
}

function cutTo(kit: CanvasTools, photo: OpenPhoto, { width, height }: Size): Image {
  const name = `${width}x${height}`;
  const had = photo.cut.get(name);
  if (had) return had;
  const by = Math.max(width / photo.width, height / photo.height);
  const shader = kit.look(photo.image, { tile: 'clamp', small: by < 1, place: { sx: by, sy: by, x: (width - photo.width * by) / 2, y: (height - photo.height * by) / 2 } });
  const image = kit.flat(shader, { width, height });
  kit.drop(shader);
  photo.cut.set(name, image);
  return image;
}

/** One of somebody else is written down first, until it has shown that it goes well here (data/lens/ledger.ts). */
async function draw(frame: Image, made: Made | null, how: How, size: Size): Promise<Image> {
  const name = made?.look.by ? nameOf(made.look) : null;
  const trial = name && !isFine(name) ? tryOn(name) : null;
  try {
    return await drawOn(frame, made, how, size);
  } finally {
    trial?.over();
  }
}

async function drawOn(frame: Image, made: Made | null, how: How, size: Size): Promise<Image> {
  const kit = await kitNow();
  if (!made) {
    const shader = kit.look(frame, { tile: 'clamp', small: false });
    const image = kit.flat(shader, size);
    kit.drop(shader);
    return image;
  }
  const lens = await lensOf(made);
  let out: Image | null = null;
  lens.draw(frame, { ...size, time: 0, seed: how.seed, touch: null, controls: placed(made.controls, how.controls) }, (shader) => {
    out = kit.flat(shader, size);
  });
  return out!;
}

/** As a file that the browser holds until the page goes. This Skia opens a JPEG and does not write one, which a browser does. */
async function written(image: Image, quality: number): Promise<string> {
  const [ck, kit] = await Promise.all([canvasKit(), kitNow()]);
  const [width, height] = [image.width(), image.height()];
  const points = image.readPixels(0, 0, { width, height, colorType: ck.ColorType.RGBA_8888, alphaType: ck.AlphaType.Unpremul, colorSpace: ck.ColorSpace.SRGB });
  kit.drop(image);
  if (!points) throw new Error('the picture was not written');
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  canvas.getContext('2d', { colorSpace: 'srgb' })!.putImageData(new ImageData(new Uint8ClampedArray(points as Uint8Array<ArrayBuffer>), width, height), 0, 0);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', quality / 100));
  if (!blob) throw new Error('the picture was not written');
  return URL.createObjectURL(blob);
}

export async function drawn(photo: OpenPhoto, made: Made | null, how: How, size: Size): Promise<string> {
  return written(await draw(cutTo(await kitNow(), photo, size), made, how, size), 86);
}

export async function painted(uri: string, made: Made, how: How, quality = 92): Promise<{ uri: string; width: number; height: number }> {
  const photo = await openPhoto(uri, 4096);
  if (!photo) throw new Error('the photo does not open');
  try {
    return { uri: await written(await draw(photo.image, made, how, photo), quality), width: photo.width, height: photo.height };
  } finally {
    photo.drop();
  }
}
