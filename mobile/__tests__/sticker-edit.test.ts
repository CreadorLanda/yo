import { expect, test } from 'bun:test';

import {
  DEFAULT_EDIT,
  MAX_TEXT_LENGTH,
  MAX_ZOOM,
  clampPan,
  drawnSize,
  isUntouched,
  panBy,
  rotateBy,
  setOutline,
  setText,
  setZoom,
} from '@/data/sticker-edit';

test('an untouched edit is the automatic fit: the whole picture, centred (#276)', () => {
  expect(isUntouched(DEFAULT_EDIT)).toBe(true);
  expect(drawnSize(2000, 1000, DEFAULT_EDIT)).toEqual({ width: 512, height: 256 });
});

test('rotating a quarter turn swaps the picture sides, and four turns come home', () => {
  const once = rotateBy(DEFAULT_EDIT, 1);
  expect(once.rotation).toBe(90);
  expect(drawnSize(2000, 1000, once)).toEqual({ width: 256, height: 512 });
  let e = DEFAULT_EDIT;
  for (let i = 0; i < 4; i += 1) e = rotateBy(e, 1);
  expect(e.rotation).toBe(0);
  expect(rotateBy(DEFAULT_EDIT, -1).rotation).toBe(270);
});

test('rotating resets the pan instead of guessing which way it should go', () => {
  const zoomed = panBy(setZoom(DEFAULT_EDIT, 3, 1000, 1000), 0.2, 0.1, 1000, 1000);
  expect(zoomed.panX).not.toBe(0);
  const turned = rotateBy(zoomed, 1);
  expect([turned.panX, turned.panY]).toEqual([0, 0]);
});

test('zoom stays between the whole picture and four times that', () => {
  expect(setZoom(DEFAULT_EDIT, 0.2, 1000, 1000).zoom).toBe(1);
  expect(setZoom(DEFAULT_EDIT, 99, 1000, 1000).zoom).toBe(MAX_ZOOM);
  expect(setZoom(DEFAULT_EDIT, Number.NaN, 1000, 1000).zoom).toBe(1);
});

test('zoomed in, the picture slides only until its edge reaches the canvas edge', () => {
  const zoomed = setZoom(DEFAULT_EDIT, 2, 1000, 1000); // drawn 1024 on a 512 canvas
  const far = panBy(zoomed, 5, -5, 1000, 1000);
  expect(far.panX).toBeCloseTo(0.5, 5);
  expect(far.panY).toBeCloseTo(-0.5, 5);
});

test('not zoomed, a picture that does not fill the canvas cannot be panned along that side', () => {
  const wide = panBy(DEFAULT_EDIT, 0.4, 0.4, 2000, 1000); // 512 x 256
  expect(wide.panX).toBe(0);
  expect(wide.panY).toBe(0);
});

test('an outline insets the picture so the outline is never cut off at the edge', () => {
  const edit = setOutline(DEFAULT_EDIT, { color: '#ffffff', width: 20 }, 1000, 1000);
  expect(edit.outline).toEqual({ color: '#FFFFFF', width: 20 });
  expect(drawnSize(1000, 1000, edit)).toEqual({ width: 472, height: 472 });
});

test('an outline with a bad colour or no width is no outline, and the width is capped', () => {
  expect(setOutline(DEFAULT_EDIT, { color: 'red', width: 8 }, 100, 100).outline).toBeNull();
  expect(setOutline(DEFAULT_EDIT, { color: '#000000', width: 0 }, 100, 100).outline).toBeNull();
  expect(setOutline(DEFAULT_EDIT, { color: '#000000', width: 999 }, 100, 100).outline?.width).toBe(40);
  expect(setOutline(DEFAULT_EDIT, null, 100, 100).outline).toBeNull();
});

test('turning the outline on re-clamps a pan that no longer fits', () => {
  const zoomed = panBy(setZoom(DEFAULT_EDIT, 2, 1000, 1000), 5, 0, 1000, 1000);
  expect(zoomed.panX).toBeCloseTo(0.5, 5);
  const outlined = setOutline(zoomed, { color: '#FFFFFF', width: 20 }, 1000, 1000);
  // drawn is now 944 wide: the pan limit shrinks to (944-512)/2/512.
  expect(outlined.panX).toBeCloseTo(((472 * 2 - 512) / 2) / 512, 5);
});

test('text is tidied and capped, and empty text is no text', () => {
  const t = setText(DEFAULT_EDIT, { value: '  hello   world  ', color: '#ff3b30', y: 0.5 }).text;
  expect(t).toEqual({ value: 'hello world', color: '#FF3B30', y: 0.5 });
  expect(setText(DEFAULT_EDIT, { value: '   ', color: '#FFFFFF', y: 0.5 }).text).toBeNull();
  expect(setText(DEFAULT_EDIT, { value: 'x'.repeat(200), color: '#FFFFFF', y: 0.5 }).text?.value).toHaveLength(MAX_TEXT_LENGTH);
});

test('text keeps to a legal colour and stays on the canvas', () => {
  const t = setText(DEFAULT_EDIT, { value: 'a', color: 'nope', y: 5 }).text;
  expect(t?.color).toBe('#FFFFFF');
  expect(t?.y).toBe(0.9);
  expect(setText(DEFAULT_EDIT, { value: 'a', color: '#FFFFFF', y: Number.NaN }).text?.y).toBe(0.82);
});

test('clampPan tolerates a broken pan', () => {
  expect(clampPan({ ...DEFAULT_EDIT, panX: Number.NaN, panY: Infinity }, 100, 100)).toEqual({ panX: 0, panY: 0 });
});

test('any change makes the edit not untouched', () => {
  expect(isUntouched(rotateBy(DEFAULT_EDIT, 1))).toBe(false);
  expect(isUntouched(setText(DEFAULT_EDIT, { value: 'a', color: '#FFFFFF', y: 0.5 }))).toBe(false);
});
