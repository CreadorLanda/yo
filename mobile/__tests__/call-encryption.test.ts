import { EventEmitter } from 'node:events';

import { expect, test } from 'bun:test';
import type { Room } from 'livekit-client';

import { encryptionStep, watchCallEncryption } from '@/data/call-encryption';
import { bytesToB64url } from '@/data/crypto/encoding';

/**
 * Phones said a call was end-to-end encrypted and sent it in the clear: the key
 * went to LiveKit as a prop nobody reads. Now it is used, and these are the
 * calls where only one side can use it.
 */
type FakeTrack = { isEncrypted: boolean; isDesired: boolean; setSubscribed: (on: boolean) => void };

const KEY = bytesToB64url(new Uint8Array(32).fill(7));
const OTHER_KEY = bytesToB64url(new Uint8Array(32).fill(8));

function fakeRoom() {
  const events = new EventEmitter();
  const tracks = new Map<string, FakeTrack>();
  const sent: { payload: Uint8Array; topic?: string }[] = [];
  const room = Object.assign(events, {
    localParticipant: {
      publishData: async (payload: Uint8Array, options: { topic?: string }) => void sent.push({ payload, ...options }),
    },
    remoteParticipants: new Map([['peer', { trackPublications: tracks }]]),
  });
  return {
    room: room as unknown as Room,
    listeners: () => events.eventNames().length,
    publish(sid: string, isEncrypted: boolean) {
      const track: FakeTrack = { isEncrypted, isDesired: true, setSubscribed: (on) => void (track.isDesired = on) };
      tracks.set(sid, track);
      events.emit('trackPublished');
      return track;
    },
    sent,
    connect: () => events.emit('connected'),
    hear: (m: { payload: Uint8Array; topic?: string }) =>
      events.emit('dataReceived', m.payload, { identity: 'peer' }, 0, m.topic),
  };
}

test('both sides encrypt: nothing changes', () => {
  let drops = 0;
  const f = fakeRoom();
  watchCallEncryption(f.room, { key: () => KEY, drop: () => (drops += 1) });
  const track = f.publish('a', true);
  expect(drops).toBe(0);
  expect(track.isDesired).toBe(true);
});

test('the other side sends in the clear: this one stops claiming the call is encrypted', () => {
  let key: string | null = KEY;
  const f = fakeRoom();
  watchCallEncryption(f.room, { key: () => key, drop: () => (key = null) });
  f.publish('a', true);
  expect(key).toBe(KEY);
  f.publish('b', false);
  expect(key).toBeNull();
});

test('without the key an encrypted track is not played, and the readable one that follows is', () => {
  const f = fakeRoom();
  watchCallEncryption(f.room, { key: () => null, drop: () => {} });
  const noise = f.publish('a', true);
  const clear = f.publish('b', false);
  expect(noise.isDesired).toBe(false);
  expect(clear.isDesired).toBe(true);
});

/** Two sides in one call, each hearing what the other sends. */
function call(mine: string | null, theirs: string | null) {
  const sides = [mine, theirs].map((key) => {
    const f = fakeRoom();
    const side = { f, key };
    watchCallEncryption(f.room, { key: () => side.key, drop: () => (side.key = null) });
    return side;
  });
  const [a, b] = sides;
  // The first to come in speaks to an empty room.
  a.f.connect();
  a.f.sent.length = 0;
  b.f.connect();
  for (let i = 0; i < 5; i += 1) {
    b.f.sent.splice(0).forEach(a.f.hear);
    a.f.sent.splice(0).forEach(b.f.hear);
  }
  return { a, b };
}

test('the same key on both sides is kept, and nobody goes on answering for ever', () => {
  const { a, b } = call(KEY, KEY);
  expect([a.key, b.key]).toEqual([KEY, KEY]);
  expect(a.f.sent.length + b.f.sent.length).toBe(0);
});

test('different keys, or one missing, are noticed by both without a frame being lost first', () => {
  const different = call(KEY, OTHER_KEY);
  expect([different.a.key, different.b.key]).toEqual([null, null]);
  expect(call(KEY, null).a.key).toBeNull();
  expect(call(null, KEY).b.key).toBeNull();
});

test('the proof does not carry any of the key, and other messages are not taken for one', () => {
  const f = fakeRoom();
  let drops = 0;
  watchCallEncryption(f.room, { key: () => KEY, drop: () => (drops += 1) });
  f.connect();
  const proof = String.fromCharCode(...f.sent[0].payload);
  expect(proof).toHaveLength(22);
  expect(KEY).not.toContain(proof.slice(0, 6));
  f.hear({ payload: new Uint8Array([1]), topic: 'hearts' });
  expect(drops).toBe(0);
});

test('it stops following the room when the call is left', () => {
  let drops = 0;
  const f = fakeRoom();
  const stop = watchCallEncryption(f.room, { key: () => KEY, drop: () => (drops += 1) });
  stop();
  f.publish('a', false);
  expect(drops).toBe(0);
  expect(f.listeners()).toBe(0);
});

test('a call with nobody sending yet is left alone', () => {
  expect(encryptionStep(true, [])).toBe('keep');
  expect(encryptionStep(false, [])).toBe('keep');
});

test('no call hands its key to a component that ignores it', async () => {
  const runner = await Bun.file('components/call/call-runner.tsx').text();
  expect(runner).not.toContain('as never');
  expect(runner).not.toContain('keyProviderOptions');
  expect(await Bun.file('components/call/call-room.ts').text()).toContain('e2ee: { e2eeManager: new RNE2EEManager(keys) }');
});
