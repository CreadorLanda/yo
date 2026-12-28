import { expect, test } from 'bun:test';

import { iosWindow, shapeOf, windowOf } from '@/data/call-window';

const one = (id: string, isLocal = false, isSpeaking = false) => ({ participant: { id, isLocal, isSpeaking } });

test('the window has whoever speaks, and never the person themselves', () => {
  expect(windowOf([one('me', true, true), one('bia'), one('landa', false, true)])?.participant.id).toBe('landa');
  expect(windowOf([one('me', true), one('bia'), one('landa')])?.participant.id).toBe('bia');
  expect(windowOf([one('me', true, true)])).toBeUndefined();
});

test('it stays with whoever has it, whoever speaks, while they have a picture', () => {
  const as = (id: string, isSpeaking = false) => ({ participant: { ...one(id, false, isSpeaking).participant, identity: id } });
  expect(windowOf([as('bia'), as('landa', true)], 'bia')?.participant.id).toBe('bia');
  expect(windowOf([as('landa'), as('caio', true)], 'bia')?.participant.id).toBe('caio');
});

test('it stands or lies as the picture does', () => {
  expect(shapeOf({ width: 1280, height: 720 })).toEqual({ width: 16, height: 9 });
  for (const picture of [undefined, { width: 0, height: 0 }, { width: 720, height: 1280 }]) expect(shapeOf(picture)).toEqual({ width: 9, height: 16 });
  expect(iosWindow({ publication: { dimensions: { width: 1280, height: 720 } } })).toMatchObject({ startAutomatically: true, preferredSize: { width: 16 } });
});
