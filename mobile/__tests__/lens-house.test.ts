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

  /** How light the eye finds a colour, from 0 to 100. */
  const lightOf = (c: readonly number[]): number => {
    const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
  };

  test('the one that looks after skin makes none of it lighter or darker, however much of it there is', () => {
    const skin = HOUSE.find((h) => h.id === 'skin')!;
    for (const at of [0, 0.25, starts(skin), 1])
      for (const c of SKINS) {
        const by = lightOf(draw(skin, c, at)) - lightOf(c);
        expect(`${c} at ${at}: ${Math.abs(by) <= 1 ? 'the same' : by}`).toBe(`${c} at ${at}: the same`);
      }
  }, 60_000);

  test('and no look on a whole picture lifts a dark skin into another one', () => {
    for (const h of HOUSE.filter((x) => !old.includes(x.id)))
      for (const c of SKINS.slice(0, 4)) {
        const by = lightOf(draw(h, c, starts(h))) - lightOf(c);
        expect(`${h.id} ${c}: ${by <= 6 ? 'right' : by}`).toBe(`${h.id} ${c}: right`);
      }
  }, 60_000);

  test('at nothing, the ones that only change colour change nothing', () => {
    for (const id of ['skin', 'clear', 'late', 'earth', 'sea', 'vivid', 'warm', 'cool', 'fade', 'dusk', 'mono', 'noir', 'sepia']) {
      const out = draw(HOUSE.find((h) => h.id === id)!, [172, 118, 86], 0);
      [172, 118, 86].forEach((v, k) => expect(Math.abs(out[k] - v)).toBeLessThanOrEqual(1));
    }
  });
});
