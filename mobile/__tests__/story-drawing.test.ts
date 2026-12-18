import { expect, test } from 'bun:test';

import {
  MAX_DRAW_POINTS,
  MAX_DRAW_STROKES,
  addStroke,
  blurStrokes,
  drawingIsFull,
  inkStrokes,
  readDrawing,
  simplifyStroke,
  strokePath,
  undoStroke,
  withDrawing,
  type StoryStroke,
} from '@/data/story-drawing';
import { parseStoryCaption } from '@/data/story-composition';

const line = (color = '#FF3B30', n = 5): StoryStroke => ({
  color,
  width: 0.018,
  points: Array.from({ length: n }, (_, i) => [0.1 + i * 0.05, 0.3 + i * 0.05] as [number, number]),
});

test('a drawing with no strokes leaves the caption exactly as it was', () => {
  expect(withDrawing('hello', [])).toBe('hello');
  expect(withDrawing('', [])).toBe('');
});

test('strokes survive a write and a read, with colour, brush and points', () => {
  const caption = withDrawing('', [line('#0a84ff'), line('#FFFFFF', 3)]);
  const back = readDrawing(caption);
  expect(back).toHaveLength(2);
  expect(back[0].color).toBe('#0A84FF');
  expect(back[0].width).toBe(0.018);
  expect(back[0].points[1]).toEqual([0.15, 0.35]);
});

test('plain text becomes v1 json and an old reader still gets the words', () => {
  const caption = withDrawing('hi there', [line()]);
  expect(JSON.parse(caption).v).toBe(1);
  expect(parseStoryCaption('image', caption).displayCaption).toBe('hi there');
});

test('a drawing keeps the stickers and the text style already in the caption', () => {
  const base = JSON.stringify({ v: 1, text: 'x', color: '#FF3B30', bg: 'solid' });
  const out = JSON.parse(withDrawing(base, [line()]));
  expect(out.color).toBe('#FF3B30');
  expect(out.bg).toBe('solid');
  expect(out.draw).toHaveLength(1);
});

test('a drawing alone, with no text, still reads back', () => {
  expect(readDrawing(withDrawing('', [line()]))).toHaveLength(1);
});

test('coordinates are clamped to the frame and bad values are dropped', () => {
  const caption = withDrawing('', [
    { color: '#FF3B30', width: 9, points: [[-1, 2], [Number.NaN, 0.5], [0.5, 0.5]] },
    { color: 'red', width: 0.02, points: [[0.1, 0.1]] },
  ]);
  const back = readDrawing(caption);
  expect(back).toHaveLength(1);
  expect(back[0].width).toBe(0.1);
  expect(back[0].points).toEqual([[0, 1], [0.5, 0.5]]);
});

test('readDrawing ignores garbage without throwing', () => {
  expect(readDrawing('')).toEqual([]);
  expect(readDrawing('plain')).toEqual([]);
  expect(readDrawing('{not json')).toEqual([]);
  expect(readDrawing(JSON.stringify({ draw: 'no' }))).toEqual([]);
  expect(readDrawing(JSON.stringify({ draw: [null, 3, { c: 1 }, { c: '#FF3B30', w: 0.01, p: 'x' }] }))).toEqual([]);
});

test('simplify drops points that barely move and keeps both ends', () => {
  const dense: StoryStroke = {
    color: '#FF3B30',
    width: 0.018,
    points: Array.from({ length: 200 }, (_, i) => [0.2 + i * 0.0002, 0.5] as [number, number]),
  };
  const out = simplifyStroke(dense)!;
  expect(out.points.length).toBeLessThan(30);
  expect(out.points[0]).toEqual([0.2, 0.5]);
  expect(out.points[out.points.length - 1]).toEqual([0.24, 0.5]);
});

test('a tap is a single point', () => {
  const out = simplifyStroke({ color: '#FF3B30', width: 0.02, points: [[0.4, 0.4]] })!;
  expect(out.points).toHaveLength(1);
  expect(strokePath(out, 100, 200)).toContain('M 40 80');
});

test('undo takes the last stroke back, and nothing from an empty drawing', () => {
  const two = addStroke(addStroke([], line()), line('#FFFFFF'));
  expect(two).toHaveLength(2);
  expect(undoStroke(two)).toEqual([two[0]]);
  expect(undoStroke([])).toEqual([]);
});

test('a story cannot carry more strokes or points than the limits', () => {
  let strokes: StoryStroke[] = [];
  for (let i = 0; i < MAX_DRAW_STROKES + 5; i += 1) strokes = addStroke(strokes, line('#FF3B30', 3));
  expect(strokes).toHaveLength(MAX_DRAW_STROKES);

  const big: StoryStroke = {
    color: '#FF3B30',
    width: 0.02,
    points: Array.from({ length: MAX_DRAW_POINTS + 10 }, (_, i) => [(i % 100) / 100, Math.floor(i / 100) / 100 + 0.001 * (i % 2 ? 1 : 0)] as [number, number]),
  };
  const written = readDrawing(withDrawing('', [big]));
  expect(written.reduce((n, s) => n + s.points.length, 0)).toBeLessThanOrEqual(MAX_DRAW_POINTS);
});

test('the path is in frame pixels', () => {
  const d = strokePath(line(), 200, 400);
  expect(d.startsWith('M 20 120')).toBe(true);
});

test('parseStoryCaption exposes the drawing, and omits it when there is none', () => {
  const withLines = parseStoryCaption('image', withDrawing('', [line()]));
  expect(withLines.drawing).toHaveLength(1);
  expect('drawing' in parseStoryCaption('image', 'plain')).toBe(false);
});

test('a full drawing says so before a new line is started', () => {
  let strokes: StoryStroke[] = [];
  expect(drawingIsFull(strokes)).toBe(false);
  for (let i = 0; i < MAX_DRAW_STROKES; i += 1) strokes = addStroke(strokes, line('#FF3B30', 3));
  expect(drawingIsFull(strokes)).toBe(true);
});

test('a full drawing is small enough to ride in every feed fetch (#427)', () => {
  let strokes: StoryStroke[] = [];
  for (let s = 0; s < MAX_DRAW_STROKES; s += 1) {
    const points: [number, number][] = Array.from({ length: Math.floor(MAX_DRAW_POINTS / MAX_DRAW_STROKES) }, (_, i) => [
      0.123 + (i % 7) * 0.111,
      0.456 + (i % 5) * 0.077,
    ]);
    strokes = addStroke(strokes, { color: '#FF3B30', width: 0.018, points });
  }
  const caption = withDrawing('', strokes);
  expect(readDrawing(caption).length).toBeGreaterThan(0);
  expect(caption.length).toBeLessThan(20_000);
});

test('points are carried as one flat list of thousandths', () => {
  const caption = withDrawing('', [{ color: '#FF3B30', width: 0.018, points: [[0.1234, 0.5], [0.9, 0.001]] }]);
  expect(JSON.parse(caption).draw[0].p).toEqual([123, 500, 900, 1]);
});

test('an odd trailing number is ignored, not read as half a point', () => {
  const back = readDrawing(JSON.stringify({ draw: [{ c: '#FF3B30', w: 0.02, p: [100, 200, 300] }] }));
  expect(back[0].points).toEqual([[0.1, 0.2]]);
});

test('blur strokes survive simplifying but never reach the caption (#559)', () => {
  const blur: StoryStroke = { ...line('#FFFFFF'), blur: true };
  const strokes = addStroke(addStroke([], line()), blur);
  expect(strokes).toHaveLength(2);
  expect(strokes[1].blur).toBe(true);
  expect(blurStrokes(strokes)).toHaveLength(1);
  expect(inkStrokes(strokes)).toHaveLength(1);

  const caption = withDrawing('hi', strokes);
  const back = readDrawing(caption);
  expect(back).toHaveLength(1);
  expect(back[0].color).toBe('#FF3B30');
  expect(back[0].blur).toBeUndefined();
  // Only blur: the caption stays exactly as it was.
  expect(withDrawing('hi', [strokes[1]])).toBe('hi');
});
