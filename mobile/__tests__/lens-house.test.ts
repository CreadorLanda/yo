import { beforeAll, describe, expect, test } from 'bun:test';
import CanvasKitInit, { type CanvasKit, type Image } from 'canvaskit-wasm';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

import { checkFilter } from '../data/lens/check';
import { makeLens } from '../data/lens/draw';
import { HOUSE } from '../data/lens/house';
import { canvasTools, type CanvasTools } from '../data/lens/kit-canvas';
import { pictures } from '../scripts/lens-art';

const FOLDER = 'assets/lens';
let ck: CanvasKit;
let kit: CanvasTools;
beforeAll(async () => {
  ck = await CanvasKitInit();
  kit = canvasTools(ck);
});

const info = (width: number, height: number) => ({ width, height, colorType: ck.ColorType.RGBA_8888, alphaType: ck.AlphaType.Unpremul, colorSpace: ck.ColorSpace.SRGB });
function open(bytes: Uint8Array): { points: Uint8Array; width: number; height: number } {
  const image = ck.MakeImageFromEncoded(bytes)!;
  const [width, height] = [image.width(), image.height()];
  const points = image.readPixels(0, 0, info(width, height)) as Uint8Array;
  image.delete();
  return { points, width, height };
}

test('the pictures in the app are the ones the script makes', () => {
  expect(readdirSync(FOLDER).sort()).toEqual(Object.keys(pictures).sort());
  for (const [name, make] of Object.entries(pictures)) {
    const [there, made] = [open(new Uint8Array(readFileSync(`${FOLDER}/${name}`))), open(make())];
    expect([there.width, there.height]).toEqual([made.width, made.height]);
    // The sine of one machine is not to the last bit the sine of another.
    let far = 0;
    for (let i = 0; i < there.points.length; i++) far = Math.max(far, Math.abs(there.points[i] - made.points[i]));
    expect(`${name} ${far <= 1}`).toBe(`${name} true`);
  }
});

test('and the app has a name for each', () => {
  const text = readFileSync('data/lens/house-art.ts', 'utf8');
  for (const name of Object.keys(pictures)) expect(text).toContain(`'${name}': require('@/assets/lens/${name}')`);
});

describe('each of ours', () => {
  const compile = (sksl: string) => {
    let said: string | null = null;
    ck.RuntimeEffect.Make(sksl, (e) => {
      said = e;
    })?.delete();
    return said;
  };
  const checked = (h: (typeof HOUSE)[number]) =>
    checkFilter({
      files: {
        has: (p) => p === 'filter.json' || p in h.shaders || existsSync(`${FOLDER}/${p}`),
        text: (p) => (p === 'filter.json' ? JSON.stringify(h.recipe) : (h.shaders[p] ?? null)),
        sizeOf: (p) => open(new Uint8Array(readFileSync(`${FOLDER}/${p}`))),
      },
      compile,
    });

  test('is a recipe like the ones we ask of others, and has nothing to be told', () => {
    for (const h of HOUSE) expect({ id: h.id, findings: checked(h).findings }).toEqual({ id: h.id, findings: [] });
    expect(new Set(HOUSE.map((h) => h.id)).size).toBe(HOUSE.length);
  });

  test('has a short name in both languages, and one control', () => {
    for (const h of HOUSE) {
      for (const name of [h.name.pt, h.name.en]) expect(name.length >= 3 && name.length <= 12).toBe(true);
      expect(h.recipe.controls?.length).toBe(1);
    }
  });

  /** From a public scale of skin tones, the darkest first, and one more that lies in the shade. */
  const SKINS = [[41, 36, 32], [58, 49, 42], [96, 65, 52], [130, 92, 67], [160, 126, 86], [215, 189, 150], [246, 237, 228]];
  const draw = (h: (typeof HOUSE)[number], colour: readonly number[], at: number): number[] => {
    const { program } = checked(h);
    const files = program!.pictures.map((p) => kit.open(new Uint8Array(readFileSync(`${FOLDER}/${p}`)))!);
    const lens = makeLens(kit, program!, files);
    const [width, height] = [96, 128];
    const frame = ck.MakeImage({ ...info(width, height), alphaType: ck.AlphaType.Opaque }, new Uint8Array(Array.from({ length: width * height }, () => [...colour, 255]).flat()), width * 4) as Image;
    const sum = [0, 0, 0];
    lens.draw(frame, { width, height, time: 0, seed: 0.4, touch: null, controls: [at] }, (s) => {
      const drawn = kit.flat(s, { width, height });
      const p = drawn.readPixels(0, 0, info(width, height)) as Uint8Array;
      // The middle of it, where no border is.
      for (let y = 40; y < 72; y++) for (let x = 32; x < 64; x++) for (let k = 0; k < 3; k++) sum[k] += p[(y * width + x) * 4 + k];
      kit.drop(drawn);
    });
    kit.drop(frame);
    lens.drop();
    return sum.map((v) => v / (32 * 32));
  };

  const starts = (h: (typeof HOUSE)[number]) => (h.recipe.controls![0] as { start: number }).start;
  const old = ['vivid', 'warm', 'cool', 'fade', 'dusk', 'mono', 'noir', 'sepia'];

  test('no new one turns a skin green, blue or grey, from the darkest to the lightest', () => {
    for (const h of HOUSE.filter((x) => x.id !== 'silver' && !old.includes(x.id))) {
      const seen = SKINS.map((c) => draw(h, c, starts(h)));
      seen.forEach(([r, g, b], i) => {
        const [wasR, , wasB] = SKINS[i];
        expect(`${h.id} ${i}: ${r >= g - 1 && r >= b - 1}`).toBe(`${h.id} ${i}: true`);
        // All but the two ends of the scale, which have little colour of their own, keep most of theirs.
        if (i > 1 && i < 6) expect(`${h.id} ${i}: ${(r - b) / r > ((wasR - wasB) / wasR) * 0.65}`).toBe(`${h.id} ${i}: true`);
      });
      for (let i = 1; i < seen.length; i++) expect(`${h.id} ${i}: ${seen[i][1] > seen[i - 1][1]}`).toBe(`${h.id} ${i}: true`);
    }
    // It draws some hundreds of pictures one point at a time.
  }, 60_000);

  test('at nothing, the ones that only change colour change nothing', () => {
    for (const id of ['clear', 'late', 'earth', 'sea', 'vivid', 'warm', 'cool', 'fade', 'dusk', 'mono', 'noir', 'sepia']) {
      const out = draw(HOUSE.find((h) => h.id === id)!, [172, 118, 86], 0);
      [172, 118, 86].forEach((v, k) => expect(Math.abs(out[k] - v)).toBeLessThanOrEqual(1));
    }
  });
});
