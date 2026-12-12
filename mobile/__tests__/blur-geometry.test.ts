import { describe, expect, test } from 'bun:test';

import { blurSigma, coverFit, screenToImageMatrix } from '../data/blur-geometry';

const apply = (m: number[], x: number, y: number) => [m[0] * x + m[1] * y + m[2], m[3] * x + m[4] * y + m[5]];

describe('blur geometry (#559)', () => {
  test('cover fit crops the long side evenly', () => {
    // A landscape photo on a portrait stage: full height, sides cropped.
    const fit = coverFit({ width: 4000, height: 3000 }, { width: 400, height: 800 });
    expect(fit.scale).toBeCloseTo(800 / 3000);
    expect(fit.y).toBeCloseTo(0);
    expect(fit.x).toBeCloseTo((400 - 4000 * (800 / 3000)) / 2);
  });

  test('the stage centre maps to the photo centre and the corners inside it', () => {
    const image = { width: 4000, height: 3000 };
    const m = screenToImageMatrix(image, { width: 400, height: 800 });
    const [cx, cy] = apply(m, 200, 400);
    expect(cx).toBeCloseTo(2000);
    expect(cy).toBeCloseTo(1500);
    const [lx, ty] = apply(m, 0, 0);
    expect(ty).toBeCloseTo(0);
    expect(lx).toBeGreaterThan(0);
  });

  test('blur grows with the picture and never goes soft', () => {
    expect(blurSigma(100)).toBe(12);
    expect(blurSigma(4000)).toBe(120);
  });
});
