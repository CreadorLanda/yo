import { afterEach, expect, test } from 'bun:test';

import { isInCall, onInCallChange, setInCall } from '@/data/incoming-call';
import { endsWhenAbandoned, silencedByCall } from '@/data/live-call';

afterEach(() => setInCall(null));

test('a call silences everything the live was sending, and nothing else', () => {
  expect(silencedByCall(true, { microphone: true, camera: true, screen: true })).toEqual(['microphone', 'camera', 'screen']);
  expect(silencedByCall(true, { microphone: true, camera: false, screen: false })).toEqual(['microphone']);
  expect(silencedByCall(true, { microphone: false, camera: false, screen: false })).toEqual([]);
});

test('without a call the live is left alone', () => {
  expect(silencedByCall(false, { microphone: true, camera: true, screen: true })).toEqual([]);
});

test('leaving while it loads ends only a live started here', () => {
  expect(endsWhenAbandoned({ host: true, started: true })).toBe(true);
  expect(endsWhenAbandoned({ host: true, started: false })).toBe(false);
  expect(endsWhenAbandoned({ host: false, started: false })).toBe(false);
});

test('a live hears that a call started and ended, once each', () => {
  const heard: boolean[] = [];
  const stop = onInCallChange(() => heard.push(isInCall()));
  setInCall('chat-1');
  setInCall('chat-1');
  setInCall(null);
  stop();
  setInCall('chat-2');
  expect(heard).toEqual([true, false]);
});
