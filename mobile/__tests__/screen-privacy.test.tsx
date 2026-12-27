import { afterEach, beforeEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create } from 'react-test-renderer';

/** With the app lock on, an Android hides the app from captures. An iPhone still takes the ones its own person asks for. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const phone = { OS: 'ios' };
let enabled = false;
let calls: string[] = [];
let turns: (s: string) => void = () => {};
mock.module('react-native', () => ({
  View: 'View',
  Platform: phone,
  StyleSheet: { create: (s: unknown) => s, absoluteFill: {} },
  AppState: { currentState: 'active', addEventListener: (_: string, f: typeof turns) => ((turns = f), { remove() {} }) },
}));
mock.module('expo-screen-capture', () => ({
  preventScreenCaptureAsync: async () => void calls.push('prevent'),
  allowScreenCaptureAsync: async () => void calls.push('allow'),
}));
mock.module('@/data/app-lock', () => ({ useAppLockPrefs: () => ({ enabled }) }));
mock.module('@/hooks/use-theme', () => ({ useTheme: () => ({ colors: { background: '#000' } }) }));
const { ScreenPrivacy } = await import('../components/ui/screen-privacy');

let made: ReturnType<typeof create> | null = null;
const show = () => act(() => void (made = create(<ScreenPrivacy />)));
beforeEach(() => void (calls = []));
afterEach(() => act(() => made?.unmount()));

test('an iPhone with the lock on takes captures, and is still covered in the list of open apps', () => {
  phone.OS = 'ios';
  enabled = true;
  show();
  expect(calls).toEqual([]);
  expect(made!.toJSON()).toBeNull();
  act(() => turns('inactive'));
  expect(made!.toJSON()).not.toBeNull();
});

test('an Android with the lock on does not, and without it does', () => {
  phone.OS = 'android';
  enabled = true;
  show();
  expect(calls).toEqual(['prevent']);
  act(() => made!.unmount());
  enabled = false;
  show();
  expect(calls).toEqual(['prevent', 'allow']);
});
