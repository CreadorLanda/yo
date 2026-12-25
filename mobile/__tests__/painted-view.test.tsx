import { afterEach, beforeEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';

/** Faces and the pieces of the games are pictures: drawn shape by shape they held the screen each time they came in. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let can = true;
let asked: [string, number, number, string | null][] = [];
mock.module('react-native', () => ({ View: 'View', StyleSheet: { create: (s: unknown) => s }, Platform: { OS: 'android', select: (o: Record<string, unknown>) => o.default } }));
mock.module('react-native-svg', () => ({ SvgXml: 'SvgXml', SvgAst: 'SvgAst', parse: (s: string) => ({ s }) }));
mock.module('expo-image', () => ({ Image: 'Image' }));
mock.module('../hooks/use-theme', () => ({ useTheme: () => ({ colors: { surfaceMuted: '#eee' } }) }));
mock.module('../data/media-cache', () => ({ ensureLocal: async () => {}, mediaIdFromURL: () => null, useCacheState: () => ({ status: 'idle' }) }));
mock.module('../data/painted', () => ({
  nameOf: (s: string) => `n${s.length}`,
  paintingOf: (name: string, _make: () => string, w: number, h: number, gone: string | null = null) => (asked.push([name, w, h, gone]), can && w > 0 ? `file:///${name}@${w}${gone === `file:///${name}@${w}` ? '-1' : ''}` : null),
}));
const { Avatar } = await import('../components/ui/avatar');
const { Drawing } = await import('../components/play/drawing');

let made: ReturnType<typeof create> | null = null;
const show = (it: React.ReactElement) => act(() => { if (made) made.update(it); else made = create(it); });
const all = (type: string): ReactTestInstance[] => made!.root.findAll((n) => (n.type as unknown) === type);
beforeEach(() => { can = true; asked = []; });
afterEach(() => { act(() => made?.unmount()); made = null; });

test('a face is a picture, the same one for sizes that look the same', () => {
  show(<Avatar id="Someone" size={44} />);
  expect(all('SvgXml')).toEqual([]);
  expect(all('Image')[0].props.source.uri).toContain('@48');
  expect(all('Image')[0].props.style).toMatchObject({ width: 44, height: 44 });
  show(<Avatar id="Someone" size={200} />);
  // As large as it is seen, not a small one stretched.
  expect(asked.at(-1)![1]).toBeGreaterThanOrEqual(200);
});

test('a photo is still the photo', () => {
  show(<Avatar id="x" uri="file:///me.jpg" size={44} />);
  expect(all('Image')[0].props.source.uri).toBe('file:///me.jpg');
  expect(asked).toEqual([]);
});

test('a face that cannot be painted is drawn as before', () => {
  can = false;
  show(<Avatar id="x" size={44} />);
  expect(all('Image')).toEqual([]);
  expect(all('SvgXml')[0].props).toMatchObject({ width: 44, height: 44 });
});

test('a piece is a picture of its size, and drawn as before when it cannot be', () => {
  show(<Drawing svg="<svg/>" w={40} h={60} />);
  expect(all('Image')[0].props.style).toMatchObject({ width: 40, height: 60 });
  expect(all('SvgAst')).toEqual([]);
  can = false;
  show(<Drawing svg="<svg a/>" w={40} h={60} />);
  expect(all('SvgAst')).toHaveLength(1);
});

test('a face that changes as a name is written is drawn: a picture of each would be made for nothing', () => {
  show(<Avatar username="He" size={104} changing />);
  expect(asked).toEqual([]);
  expect(all('SvgXml')).toHaveLength(1);
});

test('a board is drawn: painting one so large takes longer than drawing it', () => {
  show(<Drawing svg="<svg/>" w={360} h={360} />);
  expect(asked).toEqual([]);
  expect(all('SvgAst')).toHaveLength(1);
});

test('a picture that is not there any more is asked for again, and so is the next', () => {
  show(<Drawing svg="<svg/>" w={40} h={60} />);
  const uri = all('Image')[0].props.source.uri;
  act(() => all('Image')[0].props.onError());
  // Said in the call itself: whatever remembers calls would answer the same one with the same address.
  expect(asked.at(-1)![3]).toBe(uri);
  expect(all('Image')[0].props.source.uri).toBe(`${uri}-1`);
  show(<Drawing svg="<svg other/>" w={40} h={60} />);
  const other = all('Image')[0].props.source.uri;
  act(() => all('Image')[0].props.onError());
  expect(asked.at(-1)![3]).toBe(other);
  expect(all('Image')[0].props.source.uri).toBe(`${other}-1`);
});
