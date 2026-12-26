import { coverFit } from '@/data/blur-geometry';
import { bakeWear } from '@/data/lens/bake';
import type { Wear } from '@/data/lens/look';
import { BACKDROP_BLUR, BACKDROP_SHADE, clipToCanvas, resolveLayout, type LayoutItem, type Size, type StoryLayout } from '@/data/story-layout';

/** The backdrop is blurred this many times smaller, where a few points around each are enough. */
const SMALLER = 16;

const paper = ({ width, height }: Size) => {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('layout: no surface');
  pen.imageSmoothingQuality = 'high';
  return { canvas, pen };
};
const open = async (uri: string) => createImageBitmap(await (await fetch(uri)).blob(), { imageOrientation: 'from-image' });

/** Not every browser blurs on a canvas (Safari does not), so it is done here: along the rows, and then down them. */
function blur(points: ImageData, sigma: number): ImageData {
  const { width, height } = points;
  const far = Math.ceil(sigma * 3);
  const weights = Array.from({ length: 2 * far + 1 }, (_, i) => Math.exp(-((i - far) ** 2) / (2 * sigma * sigma)));
  const all = weights.reduce((sum, w) => sum + w, 0);
  const pass = (from: ArrayLike<number>, stepX: number, stepY: number) => {
    const to = new Float32Array(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        for (let k = -far; k <= far; k++) {
          const atX = Math.min(width - 1, Math.max(0, x + k * stepX));
          const atY = Math.min(height - 1, Math.max(0, y + k * stepY));
          const w = weights[k + far] / all;
          for (let c = 0; c < 4; c++) to[(y * width + x) * 4 + c] += from[(atY * width + atX) * 4 + c] * w;
        }
      }
    }
    return to;
  };
  points.data.set(pass(pass(points.data, 1, 0), 0, 1));
  return points;
}

/** The same as `bake-layout.ts`, with the canvas of the browser. */
export async function bakeLayout(
  input: { layout: StoryLayout; items: readonly LayoutItem[]; tiny?: string | null; wear: Wear },
  canvas: Size,
): Promise<string> {
  const { layout, items, wear } = input;
  const worn = async (uri: string) => open((await bakeWear(uri, wear))?.uri ?? uri);
  const out = paper(canvas);

  if (layout.backdrop === 'blur' && input.tiny) {
    const small = paper({ width: Math.round(canvas.width / SMALLER), height: Math.round(canvas.height / SMALLER) });
    const { width, height } = small.canvas;
    const back = await worn(input.tiny);
    const fit = coverFit(back, small.canvas);
    small.pen.drawImage(back, fit.x, fit.y, back.width * fit.scale, back.height * fit.scale);
    back.close();
    small.pen.putImageData(blur(small.pen.getImageData(0, 0, width, height), BACKDROP_BLUR * width), 0, 0);
    out.pen.drawImage(small.canvas, 0, 0, canvas.width, canvas.height);
    out.pen.fillStyle = `rgba(0,0,0,${BACKDROP_SHADE})`;
  } else {
    out.pen.fillStyle = layout.backdrop === 'blur' ? '#000000' : layout.backdrop;
  }
  out.pen.fillRect(0, 0, canvas.width, canvas.height);

  const by = new Map(items.map((it) => [it.key, it]));
  for (const whole of resolveLayout(layout, items, canvas)) {
    const item = by.get(whole.key);
    if (!item) continue;
    const p = clipToCanvas(whole, canvas);
    const image = await worn(item.uri);
    out.pen.save();
    out.pen.translate(p.cx, p.cy);
    out.pen.rotate((p.rotation * Math.PI) / 180);
    out.pen.beginPath();
    out.pen.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, p.radius);
    out.pen.clip();
    out.pen.drawImage(image, p.crop.x * image.width, p.crop.y * image.height, p.crop.w * image.width, p.crop.h * image.height, -p.w / 2, -p.h / 2, p.w, p.h);
    out.pen.restore();
    image.close();
  }

  const file = await new Promise<Blob | null>((then) => out.canvas.toBlob(then, 'image/jpeg', 0.92));
  if (!file) throw new Error('layout: the picture was not written');
  return URL.createObjectURL(file);
}
