import { afterEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create } from 'react-test-renderer';

/** Something that needs to know its room before it can be drawn is never shown without it. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
mock.module('react-native', () => ({ View: 'View' }));
const { useSize } = await import('../hooks/use-size');

/** What was drawn in the room, each time it was. */
let drawn: string[] = [];
function Drawn({ w, h }: { w: number; h: number }) {
  drawn.push(`${w}x${h}`);
  return w > 0 ? React.createElement('Table', { w, h }) : null;
}
function Room({ guess }: { guess?: { w: number; h: number } }) {
  const { size, ref, onLayout } = useSize(guess);
  return React.createElement('View', { ref, onLayout }, <Drawn w={size.w} h={size.h} />);
}
/** What a phone answers, at once; a browser answers later, and through onLayout. */
const phone = { createNodeMock: () => ({ measureLayout(this: object, to: object, done: (...n: number[]) => void) { expect(to).toBe(this); done(0, 0, 320, 480); } }) };
let made: ReturnType<typeof create> | null = null;
afterEach(() => { act(() => made?.unmount()); made = null; drawn = []; });
const laid = (width: number, height: number) => act(() => made!.root.findByType('View' as never).props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width, height } } }));

test('on a phone the room is known before anything is shown', () => {
  // Without act, what is there right after the render is what the phone would put on the screen.
  act(() => { made = create(<Room />, phone); });
  expect(made!.root.findAllByType('Table' as never)[0].props).toEqual({ w: 320, h: 480 });
  expect(drawn).toEqual(['0x0', '320x480']);
});

test('being told the same again draws nothing again, and another size does', () => {
  act(() => { made = create(<Room />, phone); });
  drawn = [];
  laid(320, 480);
  expect(drawn).toEqual([]);
  laid(480, 320);
  expect(drawn).toEqual(['480x320']);
});

test('where it cannot be asked it is told', () => {
  act(() => { made = create(<Room />); });
  expect(made!.root.findAllByType('Table' as never)).toHaveLength(0);
  laid(300, 200);
  expect(made!.root.findAllByType('Table' as never)[0].props).toEqual({ w: 300, h: 200 });
});

test('worked out beforehand and right, it is drawn once', () => {
  // A phone rounds to its own pixels.
  act(() => { made = create(<Room guess={{ w: 320.3, h: 479.8 }} />, phone); });
  laid(320, 480);
  expect(drawn).toEqual(['320.3x479.8']);
});

test('worked out wrong, it is put right', () => {
  act(() => { made = create(<Room guess={{ w: 320, h: 500 }} />, phone); });
  expect(drawn).toEqual(['320x500', '320x480']);
});

test('what it was wrong by is not carried to another guess', () => {
  act(() => { made = create(<Room guess={{ w: 320, h: 660 }} />, phone); });
  drawn = [];
  // The result card was not counted on. Now it is, and it is one card, not two.
  act(() => made!.update(<Room guess={{ w: 320, h: 480 }} />));
  expect(drawn).toEqual(['320x480']);
});

test('when nobody works it out any more, it is what it was until it is told', () => {
  act(() => { made = create(<Room guess={{ w: 320, h: 480 }} />); });
  drawn = [];
  act(() => made!.update(<Room />));
  expect(drawn).toEqual(['320x480']);
  laid(320, 600);
  // Back to what was worked out before, and not to what was there in between.
  act(() => made!.update(<Room guess={{ w: 320, h: 480 }} />));
  expect(drawn.at(-1)).toBe('320x480');
});
