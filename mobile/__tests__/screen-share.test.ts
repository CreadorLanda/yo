import { expect, test } from 'bun:test';

import { canShareScreen, screenToShow } from '@/data/screen-share';

const screen = (id: string, isLocal = false, isMuted = false) => ({ participant: { identity: id, isLocal }, publication: { isMuted } });

test('the screen of somebody else is what is shown', () => {
  expect(screenToShow([screen('bia')])?.participant.identity).toBe('bia');
  expect(screenToShow([])).toBeUndefined();
  expect(screenToShow([screen('bia', false, true)])).toBeUndefined();
});

test('whoever is sharing is shown no screen: theirs would mirror itself, and another would be shared again', () => {
  expect(screenToShow([screen('me', true)])).toBeUndefined();
  expect(screenToShow([screen('bia'), screen('me', true)])).toBeUndefined();
});

test('a screen is shared from an Android, in a video call somebody is in', () => {
  const ok = { os: 'android', mode: 'video', connected: true } as const;
  expect(canShareScreen(ok)).toBe(true);
  expect(canShareScreen({ ...ok, os: 'ios' })).toBe(false);
  expect(canShareScreen({ ...ok, mode: 'voice' })).toBe(false);
  expect(canShareScreen({ ...ok, connected: false })).toBe(false);
});
