/**
 * The same recipe in the three places that draw one: our module (`draw`, built
 * by build.sh), CanvasKit, and React Native Skia by way of its own twin for
 * browsers. Each point has to come out the same, within two in 255.
 *
 *   bun modules/zwo-lens/tests/same.ts <folder of build.sh> [words of a name]
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import type { Skia as SkiaApi } from '@shopify/react-native-skia';
import CanvasKitInit, { type CanvasKit, type Image } from 'canvaskit-wasm';

import { makeLens, type Kit } from '@/data/lens/draw';
import { canvasTools } from '@/data/lens/kit-canvas';
import { skiaTools } from '@/data/lens/kit-skia';
import { written, type Moment } from '@/data/lens/program';

import { photos, type Photo } from './photos';
import { recipes } from './recipes';

// What the package has for browsers, without the rest of it, which wants a phone.
const { JsiSkApi } = require('@shopify/react-native-skia/lib/module/skia/web/JsiSkia') as { JsiSkApi: (ck: CanvasKit) => typeof SkiaApi };

const ALLOWED = 2;
/**
 * Between two points a card measures in 256ths, and on the edge of a black letter
 * on white paper that is one more, or two. Never more than this, and of ten
 * thousand points no more than three.
 */
const EDGE = 4;
const EDGES_MOST = 3 / 10_000;

const [folder, ...words] = process.argv.slice(2);
if (!folder) throw new Error('Say where build.sh built.');
const out = path.join(folder, 'same');
mkdirSync(out, { recursive: true });

const ck = await CanvasKitInit();
const Skia = JsiSkApi(ck);
const info = (width: number, height: number) => ({ width, height, colorType: ck.ColorType.RGBA_8888, alphaType: ck.AlphaType.Premul, colorSpace: ck.ColorSpace.SRGB });
const imageOf = ({ points, width, height }: Photo): Image => ck.MakeImage({ ...info(width, height), alphaType: ck.AlphaType.Opaque }, points, width * 4)!;

/** The same moment for all three. */
const moment = ({ width, height }: Photo, controls: readonly number[]): Moment => ({ width, height, time: 1.5, seed: 0.37, touch: [0.25, 0.75], controls });

const wanted = (await recipes()).filter((r) => words.every((w) => r.name.includes(w)));
const pictures = photos().filter((p) => !process.env.PHOTO || p.name === process.env.PHOTO);
const lines: string[] = [];
const file = (name: string) => path.join(out, name);
for (const p of pictures) writeFileSync(file(`${p.name}.points`), p.points);
for (const { name, program, files, controls } of wanted) {
  writeFileSync(file(`${name}.program`), written(program));
  lines.push(`program ${file(`${name}.program`)}`, ...files.map((f) => `picture ${f}`));
  const { time, seed, touch } = moment(pictures[0], controls);
  lines.push(`wear ${time} ${seed} ${touch![0]} ${touch![1]} ${controls.length} ${controls.join(' ')}`);
  for (const p of pictures) lines.push(`draw ${file(`${p.name}.points`)} ${p.width} ${p.height} ${file(`${name}-${p.name}.card`)}`);
}
const { stdout, stderr, status } = spawnSync(path.join(folder, 'draw'), { input: `${lines.join('\n')}\n`, encoding: 'utf8', maxBuffer: 1 << 26 });
const said = stdout.trim().split('\n');
if (status !== 0 || said.some((l) => l.startsWith('bad') || l.startsWith('failed'))) throw new Error(`${stderr}\n${said.filter((l) => !l.startsWith('drawn')).join('\n')}`);

function drawn<I, S, E>(kit: Kit<I, S, E>, frame: I, pics: I[], recipe: (typeof wanted)[number], photo: Photo, read: (image: I) => Uint8Array): Uint8Array {
  const lens = makeLens(kit, recipe.program, pics);
  let points: Uint8Array | null = null;
  lens.draw(frame, moment(photo, recipe.controls), (shader) => {
    const image = kit.flat(shader, photo);
    points = read(image);
    kit.drop(image);
  });
  lens.drop();
  return points!;
}

/** A phone opens a picture with its alpha already in the colours. The twin for browsers does not, so it is given one that has it. */
const premultiplied = (bytes: Uint8Array) => {
  const image = kit.open(bytes)!;
  const [width, height] = [image.width(), image.height()];
  const points = image.readPixels(0, 0, info(width, height)) as Uint8Array;
  image.delete();
  return Skia.Image.MakeImage({ width, height, colorType: 4, alphaType: 2 }, Skia.Data.fromBytes(points), width * 4)!;
};

const far = (a: Uint8Array, b: Uint8Array) => {
  let most = 0;
  let sum = 0;
  let over = 0;
  for (let i = 0; i < a.length; i++) {
    const d = Math.abs(a[i] - b[i]);
    most = Math.max(most, d);
    sum += d;
    if (d > ALLOWED) over++;
  }
  return { most, mean: sum / a.length, over };
};

let wrong = 0;
let edges = 0;
const kit = canvasTools(ck);
const other = skiaTools(Skia);
for (const recipe of wanted) {
  const row: string[] = [];
  for (const photo of pictures) {
    const bytes = recipe.files.map((f) => new Uint8Array(readFileSync(f)));
    const canvas = drawn(kit, imageOf(photo), bytes.map((b) => kit.open(b)!), recipe, photo, (image) => image.readPixels(0, 0, info(photo.width, photo.height)) as Uint8Array);
    const frame = Skia.Image.MakeImage({ width: photo.width, height: photo.height, colorType: 4, alphaType: 1 }, Skia.Data.fromBytes(photo.points), photo.width * 4)!;
    const skia = drawn(other, frame, bytes.map(premultiplied), recipe, photo, (image) => image.readPixels(0, 0) as Uint8Array);
    const card = new Uint8Array(readFileSync(file(`${recipe.name}-${photo.name}.card`)));
    const [a, b] = [far(canvas, card), far(canvas, skia)];
    const points = photo.width * photo.height;
    if ([a, b].some((d) => d.most > EDGE || d.over / points > EDGES_MOST)) wrong++;
    edges += a.over + b.over;
    row.push(`${photo.name} ${a.most}/${b.most}${a.over + b.over ? ` (${a.over + b.over} points)` : ''}`);
  }
  console.log(`${recipe.name.padEnd(22)} ${row.join('  ')}`);
}
console.log(wrong ? `${wrong} of ${wanted.length * pictures.length} pictures are not the same.` : `${wanted.length} recipes on ${pictures.length} pictures: all the same, within ${ALLOWED} in 255${edges ? `, but for ${edges} points on hard edges, within ${EDGE}` : ''}.`);
process.exit(wrong ? 1 : 0);
