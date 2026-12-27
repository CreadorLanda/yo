import { expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create } from 'react-test-renderer';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { __DEV__?: boolean }).__DEV__ = false;
let falls = true;
let again = 0;
mock.module('react-native', () => ({ Pressable: 'Pressable', View: 'View', StyleSheet: { create: (s: object) => s } }));
mock.module('@expo/vector-icons/Ionicons', () => ({ default: 'Icon' }));
mock.module('../components/ui/text', () => ({ Text: 'Text' }));
mock.module('../constants/theme', () => ({ Radii: {}, Spacing: {}, Typography: {} }));
mock.module('../data/mods/crew', () => ({ faceIn: () => null }));
mock.module('../data/mods/watch', () => ({ modFrame() {} }));
mock.module('../hooks/use-app-active', () => ({ useAppActive: () => true }));
mock.module('../hooks/use-theme', () => ({ useTheme: () => ({ colors: {} }) }));
mock.module('../i18n', () => ({ t: (k: string) => k }));
mock.module('../components/mods/use-mod-view', () => ({ useModView: () => ({ seen: { state: 'on', view: {}, mod: { word: () => '' } }, again: () => again++ }) }));
// As the Skia of a phone does when it is given what it does not take: while what was drawn is put on the screen, not before.
mock.module('../components/mods/mod-view', () => ({
  ModView: () => {
    React.useLayoutEffect(() => {
      if (falls) throw new Error('Invalid prop value');
    });
    return React.createElement('View', { testID: 'mod' });
  },
}));
const { ModSurface } = await import('../components/mods/surface');

test('what goes wrong while a mod is drawn takes that mod off, and nothing of the app around it', async () => {
  const said = console.error;
  console.error = () => {};
  let tree!: ReturnType<typeof create>;
  await act(async () => void (tree = create(<><ModSurface mod="ao.x.y" name="Pares" what={{} as never} />{React.createElement('View', { testID: 'app' })}</>)));
  console.error = said;
  const has = (id: string) => tree.root.findAll((n) => n.props?.testID === id).length > 0;
  expect([has('app'), has('mod')]).toEqual([true, false]);
  const button = tree.root.find((n) => (n.type as unknown) === 'Pressable');
  falls = false;
  await act(async () => button.props.onPress());
  expect([has('app'), has('mod'), again]).toEqual([true, true, 1]);
});
