import { afterEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';

/** The conversation above the keyboard: what moves, what stays, and what the finger can drag. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const platform = { OS: 'ios', Version: 18 as number | string };
mock.module('react-native', () => ({ View: 'View', Platform: platform, StyleSheet: { create: (s: unknown) => s } }));
mock.module('react-native-reanimated', () => ({ default: { View: 'Moving' } }));
mock.module('react-native-keyboard-controller', () => ({ KeyboardAvoidingView: 'Lift', KeyboardGestureArea: 'Drag' }));
const { KeyboardLift, FIELD_ID, dragsKeyboard } = await import('../components/chat/keyboard-lift');

let made: ReturnType<typeof create> | null = null;
const show = (): ReactTestInstance => {
  act(() => {
    made = create(
      <KeyboardLift inset={34} bar={60} backdrop={React.createElement('Wallpaper')}>
        {React.createElement('Thread')}
      </KeyboardLift>,
    );
  });
  return made!.root;
};
const one = (root: ReactTestInstance, type: string) => root.findAll((n) => (n.type as unknown) === type)[0];
afterEach(() => { act(() => made?.unmount()); made = null; });

test('the thread moves with the keyboard and the wallpaper stays where it is', () => {
  platform.OS = 'ios';
  const lift = one(show(), 'Lift');
  expect(one(lift, 'Thread')).toBeDefined();
  expect(one(lift, 'Wallpaper')).toBeUndefined();
  expect(one(made!.root, 'Wallpaper')).toBeDefined();
});

test('it is carried, not laid out again on every frame, and the room for the home bar goes under the keyboard', () => {
  platform.OS = 'ios';
  const lift = one(show(), 'Lift');
  expect(lift.props.behavior).toBe('translate-with-padding');
  expect(lift.props.keyboardVerticalOffset).toBe(-34);
});

test('on Android 11 and up the finger takes the keyboard down, starting at the bar', () => {
  platform.OS = 'android';
  platform.Version = 34;
  const drag = one(show(), 'Drag');
  expect(drag.props).toMatchObject({ interpolator: 'ios', offset: 60, textInputNativeID: FIELD_ID });
  expect(one(drag, 'Thread')).toBeDefined();
});

test('nowhere else is the area there: an iPhone list does it by itself', () => {
  platform.OS = 'android';
  platform.Version = 29;
  expect(one(show(), 'Drag')).toBeUndefined();
  act(() => made?.unmount());
  platform.OS = 'ios';
  expect(one(show(), 'Drag')).toBeUndefined();
  expect(dragsKeyboard('ios')).toBe('interactive');
  expect(dragsKeyboard('android')).toBe('none');
  expect(dragsKeyboard('web')).toBe('none');
});
