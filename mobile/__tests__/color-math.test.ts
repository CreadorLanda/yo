import { expect, test } from 'bun:test';

import { contrast, mix, over, shade, toRgba, tune, worst } from '../data/color-math';

test('reads every form a theme can bring', () => {
  expect(toRgba('#abc')).toEqual([170, 187, 204, 1]);
  expect(toRgba('#abcf')).toEqual([170, 187, 204, 1]);
  expect(toRgba('#112233')).toEqual([17, 34, 51, 1]);
  expect(toRgba('#11223380')[3]).toBeCloseTo(0.5, 2);
  expect(toRgba('rgba(1, 2, 3, 0.4)')).toEqual([1, 2, 3, 0.4]);
  expect(toRgba(' RGB(1,2,3) ')).toEqual([1, 2, 3, 1]);
  expect(toRgba('transparent')).toEqual([0, 0, 0, 0]);
  for (const bad of ['', 'red', '#12', 'rgb(a)', undefined as unknown as string]) expect(toRgba(bad)).toEqual([0, 0, 0, 1]);
});

test('contrast is the one accessibility tools report', () => {
  expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
  expect(contrast('#767676', '#FFFFFF')).toBeCloseTo(4.54, 2);
  expect(contrast('#0000FF', '#FFFFFF')).toBeCloseTo(8.59, 2);
  // An ink let through is measured as it lands.
  expect(contrast('rgba(0,0,0,0.5)', '#FFFFFF')).toBeCloseTo(contrast('#808080', '#FFFFFF'), 1);
  expect(worst('#767676', ['#FFFFFF', '#767676'])).toBe(1);
});

test('laying, mixing and shading keep to the ends they are given', () => {
  expect(over('rgba(255, 0, 0, 0.5)', '#0000ff')).toBe('#800080');
  expect([mix('#5B3DF5', '#FFFFFF', 0), mix('#5B3DF5', '#FFFFFF', 1)]).toEqual(['#5b3df5', '#ffffff']);
  expect(shade('#5B3DF5', 1, 1)).toBe('#5b3df5');
  const [r, g, b] = toRgba(shade('#5B3DF5', 1, 0));
  expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThan(2);
});

test('a colour that already reads stays as it is', () => {
  expect(tune('#5B3DF5', ['#FFFFFF'], 4.5)).toBe('#5B3DF5');
});

test('tuning goes no further than it has to, and keeps the hue', () => {
  const got = tune('#FFB90F', ['#FFFFFF'], 3);
  expect(contrast(got, '#FFFFFF')).toBeGreaterThanOrEqual(3);
  expect(contrast(got, '#FFFFFF')).toBeLessThan(3.2);
  const [r, g, b] = toRgba(got);
  expect(r > g && g > b).toBe(true);
});

test('a colour pales before it gives up its hue', () => {
  // No red as strong as this one reads on both, but a pale one does.
  const both = ['#000000', '#6455A8'];
  const got = tune('#EF4444', both, 4.5);
  expect(worst(got, both)).toBeGreaterThanOrEqual(4.5);
  const [r, g, b] = toRgba(got);
  expect(r - Math.max(g, b)).toBeGreaterThan(8);
});

test('there is always an ink for a single ground', () => {
  for (let v = 0; v < 256; v += 1) {
    const g = over(`rgb(${v},${v},${v})`, '#000');
    expect(worst(tune(g, [g], 4.5), [g])).toBeGreaterThanOrEqual(4.5);
  }
});
