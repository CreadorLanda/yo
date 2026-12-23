import { expect, test } from 'bun:test';

import { planVoipEvent, ringsInApp } from '@/data/voip-policy';

const CHAT = '11111111-1111-1111-1111-111111111111';

test('answering opens the call screen as an incoming call, in the right mode', () => {
  expect(planVoipEvent({ name: 'answer', chat_id: CHAT, mode: 'video' })).toEqual({
    do: 'open',
    path: `/call/${CHAT}?mode=video&incoming=1`,
    chatId: CHAT,
    mode: 'video',
  });
  expect(planVoipEvent({ name: 'answer', chat_id: CHAT, mode: 'whatever' })).toEqual({
    do: 'open',
    path: `/call/${CHAT}?mode=voice&incoming=1`,
    chatId: CHAT,
    mode: 'voice',
  });
});

test('refusing is said to the server', () => {
  expect(planVoipEvent({ name: 'decline', chat_id: CHAT })).toEqual({ do: 'decline', chatId: CHAT });
});

test('hanging up on the system screen leaves the call', () => {
  expect(planVoipEvent({ name: 'hangup', chat_id: CHAT })).toEqual({ do: 'hangup', chatId: CHAT });
  expect(planVoipEvent({ name: 'hangup', chat_id: 'abc' })).toBeNull();
});

test('the system turning the audio on and off is passed on', () => {
  expect(planVoipEvent({ name: 'audio_on', chat_id: '' })).toEqual({ do: 'audio', on: true });
  expect(planVoipEvent({ name: 'audio_off', chat_id: '' })).toEqual({ do: 'audio', on: false });
});

test('only a real chat id reaches a route or a request', () => {
  for (const bad of ['', '../../x', 'abc', `${CHAT}?x=1`, undefined]) {
    expect(planVoipEvent({ name: 'answer', chat_id: bad })).toBeNull();
    expect(planVoipEvent({ name: 'decline', chat_id: bad })).toBeNull();
  }
});

test('a PushKit token is registered only when it looks like one', () => {
  const hex = 'ab'.repeat(32);
  expect(planVoipEvent({ name: 'token', token: hex })).toEqual({ do: 'register', token: hex });
  expect(planVoipEvent({ name: 'token', token: 'nope' })).toBeNull();
  expect(planVoipEvent({ name: 'token' })).toBeNull();
});

test('unknown events do nothing', () => {
  expect(planVoipEvent({ name: 'weird', chat_id: CHAT })).toBeNull();
});

test('an iPhone rung through CallKit does not ring itself too; everything else does', () => {
  expect(ringsInApp({ voip: '1' }, 'ios')).toBe(false);
  expect(ringsInApp({}, 'ios')).toBe(true);
  expect(ringsInApp({ voip: '1' }, 'android')).toBe(true);
  expect(ringsInApp(null, 'ios')).toBe(true);
});
