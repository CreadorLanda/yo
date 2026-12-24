import { afterEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create } from 'react-test-renderer';

/** Something that needs to know its room before it can be drawn is never shown without it. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
mock.module('react-native', () => ({ View: 'View' }));
const { useSize } = await import('../hooks/use-size');

let drawn: string[] = [];
function Room({ guess }: { guess?: { w: number; h: number } }) {
  const { size, ref, onLayout } = useSize(guess);
  drawn.push(`${size.w}x${size.h}`);
  return React.createElement('View', { ref, onLayout }, size.w > 0 ? React.createElement('Table', size) : null);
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

test('worked out wrong, it is put right, and is right from the start the next time', () => {
  act(() => { made = create(<Room guess={{ w: 320, h: 500 }} />, phone); });
  expect(drawn).toEqual(['320x500', '320x480']);
  drawn = [];
  // Less room than before, and the same that was not counted on.
  act(() => made!.update(<Room guess={{ w: 320, h: 400 }} />));
  expect(drawn[0]).toBe('320x380');
});
