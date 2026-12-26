import type { CanvasKit, Image } from 'canvaskit-wasm';
import { contrast, over } from '@/data/color-math';
import { readFilter } from '@/data/creations/filter';
import { readDesign } from '@/data/creations/design';
import { checkFilter } from '@/data/lens/check';
import { makeLens } from '@/data/lens/draw';
import { canvasTools } from '@/data/lens/kit-canvas';
import type { Program } from '@/data/lens/program';
import type { Color, Drawn, DrawHow, FilterBench, ThemeBench, WornTheme } from '../test.d.ts';
import { hardToRead, wornBy } from './stages/theme/worn.ts';

/**
 * Where a filter and a theme are tried in a test, with no phone and no browser: the filter is drawn by the app's own code and
 * Skia, on the processor, and the theme is read as the app reads it. Skia weighs a lot, so this is a file of its own.
 */
const SAMPLES = ['friends', 'bay', 'table'];
const WIDE = 240;

/** What a file of the package has in it, or of the sample pictures. Null when it is not there. */
export type Read = (name: string) => Uint8Array | null;
const words = (bytes: Uint8Array | null): string | null => bytes && new TextDecoder().decode(bytes);

const place = (v: number | string, of: number): number => Math.max(0, Math.min(of - 1, Math.floor(typeof v === 'string' ? (parseFloat(v) / 100) * of : v)));
const two = (n: number) => Math.round(n).toString(16).padStart(2, '0').toUpperCase();
/** `light`: how bright it looks, from 0 to 1. */
const colorOf = (r: number, g: number, b: number, a: number): Color => ({ r: Math.round(r), g: Math.round(g), b: Math.round(b), a: Math.round(a), hex: `#${two(r)}${two(g)}${two(b)}`, light: Math.round(((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255) * 1000) / 1000 });

export type Keep = (name: string, png: Uint8Array, off: number, differs: (was: Uint8Array) => number) => void;

class Picture implements Drawn {
  constructor(
    private readonly ck: CanvasKit,
    readonly width: number,
    readonly height: number,
    private readonly points: Uint8Array,
    private readonly keep: Keep,
  ) {}
  at(x: number | string, y: number | string): Color {
    const i = (place(y, this.height) * this.width + place(x, this.width)) * 4;
    return colorOf(this.points[i], this.points[i + 1], this.points[i + 2], this.points[i + 3]);
  }
  average([x, y, w, h]: readonly [x: number | string, y: number | string, width: number | string, height: number | string] = [0, 0, '100%', '100%']): Color {
    const [x0, y0] = [place(x, this.width), place(y, this.height)];
    const [x1, y1] = [Math.min(this.width - 1, x0 + place(w, this.width)), Math.min(this.height - 1, y0 + place(h, this.height))];
    const sum = [0, 0, 0, 0];
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) for (let k = 0; k < 4; k++) sum[k] += this.points[(j * this.width + i) * 4 + k];
    const n = (x1 - x0 + 1) * (y1 - y0 + 1);
    return colorOf(sum[0] / n, sum[1] / n, sum[2] / n, sum[3] / n);
  }
  differs(other: Drawn): number {
    const them = (other as Picture).points;
    if (other.width !== this.width || other.height !== this.height) throw new Error(`One is ${this.width} by ${this.height}, and the other ${other.width} by ${other.height}.`);
    let sum = 0;
    for (let i = 0; i < them.length; i++) if (i % 4 !== 3) sum += Math.abs(them[i] - this.points[i]);
    return sum / ((them.length / 4) * 3 * 255);
  }
  png(): Uint8Array {
    const { ck } = this;
    const image = ck.MakeImage({ width: this.width, height: this.height, colorType: ck.ColorType.RGBA_8888, alphaType: ck.AlphaType.Premul, colorSpace: ck.ColorSpace.SRGB }, this.points, this.width * 4)!;
    const bytes = image.encodeToBytes()!;
    image.delete();
    return bytes;
  }
  looksLike(name: string, { off = 0.01 }: { off?: number } = {}): void {
    this.keep(name, this.png(), off, (was) => {
      const before = this.ck.MakeImageFromEncoded(was);
      if (!before || before.width() !== this.width || before.height() !== this.height) return 1;
      return this.differs(new Picture(this.ck, this.width, this.height, pointsOf(this.ck, before), this.keep));
    });
  }
}
function pointsOf(ck: CanvasKit, image: Image): Uint8Array {
  return image.readPixels(0, 0, { width: image.width(), height: image.height(), colorType: ck.ColorType.RGBA_8888, alphaType: ck.AlphaType.Premul, colorSpace: ck.ColorSpace.SRGB }) as Uint8Array;
}

/** `file`: the path of the recipe in the package. */
export function filterBench({ file, read, sample, skia, keep }: { file: string; read: Read; sample: Read; skia: () => Promise<CanvasKit>; keep: Keep }): FilterBench {
  /** Read again each time, so that a test may change a file and draw again. */
  const made = (ck: CanvasKit): { program: Program; controls: FilterBench['controls'] } => {
    const { program, filter, findings } = checkFilter({
      recipe: file,
      files: { has: (name) => read(name) !== null, text: (name) => words(read(name)) },
      compile: (sksl) => {
        let said: string | null = null;
        const effect = ck.RuntimeEffect.Make(sksl, (e) => (said = e));
        effect?.delete();
        return effect ? null : (said ?? '?');
      },
    });
    if (!program || !filter) {
      const it = findings.find((f) => f.level === 'error');
      throw new Error(it ? `${it.path}${it.line ? `:${it.line}` : ''} ${it.message.en} ${it.fix.en}` : `${file} is not a filter.`);
    }
    return { program, controls: filter.controls };
  };
  const drawn = async (dressed: boolean, controls: Record<string, number>, how: DrawHow): Promise<Drawn> => {
    const ck = await skia();
    const kit = canvasTools(ck);
    const { program, controls: known } = made(ck);
    for (const [id, v] of Object.entries(controls)) {
      const it = known.find((c) => c.id === id);
      if (!it) throw new Error(`There is no control "${id}". There is ${known.map((c) => c.id).join(', ') || 'none'}.`);
      if (!(v >= it.min && v <= it.max)) throw new Error(`"${id}" goes from ${it.min} to ${it.max}, and this is ${v}.`);
    }
    const { picture = 'friends', time = 0, seed = 0, touch = null } = how;
    let from: Image | null;
    if (picture.startsWith('#')) {
      const [w, h] = how.size ?? [64, 64];
      const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(picture);
      if (!m) throw new Error(`"${picture}" is not a colour like #FF7A59.`);
      const point = [...m.slice(1).map((v) => parseInt(v, 16)), 255];
      from = ck.MakeImage({ width: w, height: h, colorType: ck.ColorType.RGBA_8888, alphaType: ck.AlphaType.Premul, colorSpace: ck.ColorSpace.SRGB }, Uint8Array.from({ length: w * h * 4 }, (_, i) => point[i % 4]), w * 4);
    } else {
      const bytes = SAMPLES.includes(picture) ? sample(`${picture}.jpg`) : read(picture);
      if (!bytes) throw new Error(`There is no picture "${picture}". There is ${SAMPLES.join(', ')}, a colour like "#808080", or a file of the project.`);
      from = kit.open(bytes);
    }
    if (!from) throw new Error(`"${picture}" does not open as a picture.`);
    const [width, height] = how.size ?? [WIDE, Math.round((from.height() * WIDE) / from.width())];
    const now = { width, height, time, seed, touch: touch && ([...touch] as [number, number]), controls: known.map((c) => controls[c.id] ?? c.start) };
    const pictures = program.pictures.map((name) => {
      const it = kit.open(read(name)!);
      if (!it) throw new Error(`${name} does not open as a picture.`);
      return it;
    });
    const made_ = makeLens(kit, dressed ? program : { ...program, stages: [], pictures: [] }, dressed ? pictures : []);
    let points: Uint8Array | null = null;
    try {
      made_.draw(from, now, (shader) => {
        const it = kit.flat(shader, { width, height });
        points = pointsOf(ck, it);
        kit.drop(it);
      });
    } finally {
      made_.drop();
      kit.drop(from);
    }
    return new Picture(ck, width, height, points!, keep);
  };
  return {
    get controls() {
      return readFilter(words(read(file)) ?? '', (name) => read(name) !== null)?.controls ?? [];
    },
    draw: (controls = {}, how = {}) => drawn(true, controls, how),
    plain: (how = {}) => drawn(false, {}, how),
  };
}

export function themeBench({ file, name, read }: { file: string; name: string; read: Read }): ThemeBench {
  const side = (dark: boolean): WornTheme => {
    const got = readDesign(words(read(file)) ?? '', { id: 'app.test.theme', name, by: '', about: '' });
    if (!got) throw new Error(`The app does not read ${file} as a theme. "zwo check" says why.`);
    const worn = wornBy(got.pack, dark);
    const all = { ...(worn.chat as unknown as Record<string, string>), ...(worn.colors as unknown as Record<string, string>) };
    const wall = over(worn.chat.wallpaper || worn.colors.background, worn.colors.background);
    const named = (it: string) => {
      if (it.startsWith('#')) return it;
      if (!all[it] || typeof all[it] !== 'string') throw new Error(`There is no colour "${it}". There is ${Object.keys(all).filter((k) => /^(#|rgb)/.test(String(all[k]))).join(', ')}.`);
      return all[it];
    };
    return {
      colors: { ...(worn.colors as unknown as Record<string, string>) },
      chat: { ...(worn.chat as unknown as Record<string, string>) },
      layout: { ...(worn.layout as unknown as Record<string, unknown>) },
      wallpaper: got.pictures[dark ? 'dark' : 'light'] ?? null,
      contrast(ink, on) {
        const under = over(named(on), wall);
        return Math.round(contrast(over(named(ink), under), under) * 100) / 100;
      },
      hard: () => hardToRead(worn).map(({ ink, on, ratio, better }) => ({ ink, on, ratio: Math.round(ratio * 100) / 100, better })),
    };
  };
  return {
    get light() {
      return side(false);
    },
    get dark() {
      return side(true);
    },
  };
}
