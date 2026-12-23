import { beforeEach, expect, mock, test } from 'bun:test';

const left: string[] = [];
mock.module('@/data/api/lives', () => ({
  leaveLive: async (id: string) => {
    left.push(id);
  },
}));

const { closeLive, getActiveLive, liveScreenShown, openLive, patchLive, quietLivePush } = await import('@/data/active-live');
const { holdCapture, capturesHeld } = await import('@/data/capture-hold');
const { clampTo, miniBounds, restAt } = await import('@/data/mini-window');

type Grant = NonNullable<ReturnType<typeof getActiveLive>>['grant'];
const granted = (id: string, host = false) => ({ host, live: { id, host_id: 'h' } }) as unknown as Grant;
const key = () => getActiveLive()!.key;
const connected = (id: string, host = false) => {
  openLive({ id: host ? 'new' : id });
  patchLive(key(), { grant: granted(id, host) });
};

beforeEach(() => {
  closeLive();
  left.length = 0;
});

test('leaving the screen shrinks the live, and does not leave it', () => {
  const hide = liveScreenShown();
  connected('a');
  expect(getActiveLive()!.onScreen).toBe(true);
  hide();
  hide();
  expect(getActiveLive()!.onScreen).toBe(false);
  expect(left).toEqual([]);
});

test('one live screen taking the place of another never shows the small window', () => {
  const one = liveScreenShown();
  connected('a');
  const two = liveScreenShown();
  one();
  expect(getActiveLive()!.onScreen).toBe(true);
  two();
  expect(getActiveLive()!.onScreen).toBe(false);
});

test('going back to the live that is open does not open it again', () => {
  connected('a');
  const before = key();
  expect(openLive({ id: 'a' })).toBe('same');
  expect(key()).toBe(before);
});

test('a viewer switches lives, and leaves the first', () => {
  connected('a');
  expect(openLive({ id: 'b' })).toBe('opened');
  expect(left).toEqual(['a']);
  expect(getActiveLive()!.grant).toBeNull();
});

test('a host is never taken off the air by opening another live', () => {
  connected('mine', true);
  expect(openLive({ id: 'b' })).toBe('hosting');
  expect(openLive({ id: 'new', start: {} })).toBe('hosting');
  expect(openLive({ id: 'mine' })).toBe('same');
  expect(getActiveLive()!.grant!.live.id).toBe('mine');
  expect(left).toEqual([]);
});

test('once it is over, or never opened, another can take its place', () => {
  connected('mine', true);
  patchLive(key(), { stats: { hearts: 1 } as never });
  expect(openLive({ id: 'b' })).toBe('opened');
  // It had ended: there is nothing to leave.
  expect(left).toEqual([]);
  patchLive(key(), { failure: 'x' });
  expect(openLive({ id: 'b' })).toBe('opened');
});

test('an answer for a live already closed is dropped', () => {
  openLive({ id: 'a' });
  const old = key();
  openLive({ id: 'b' });
  patchLive(old, { grant: granted('a') });
  expect(getActiveLive()!.grant).toBeNull();
});

test('closing disconnects the room, whatever the server answers', () => {
  connected('a');
  let gone = false;
  patchLive(key(), { room: { disconnect: async () => void (gone = true) } });
  closeLive();
  expect(gone).toBe(true);
  expect(left).toEqual(['a']);
  expect(getActiveLive()).toBeNull();
});

test('a push stays quiet for what the open app already shows', () => {
  connected('a');
  expect(quietLivePush({ type: 'live.started', live_id: 'a' })).toBe(true);
  expect(quietLivePush({ type: 'live.started', live_id: 'b' })).toBe(false);
  expect(quietLivePush({ type: 'live.invite', live_id: 'b' })).toBe(true);
  expect(quietLivePush({ type: 'call', live_id: 'a' })).toBe(false);
  expect(quietLivePush(undefined)).toBe(false);
});

test('the microphone is held until the last one gives it back', () => {
  const one = holdCapture({ microphone: true });
  const two = holdCapture({ microphone: true, camera: true });
  one();
  one();
  expect(capturesHeld()).toEqual({ microphone: true, camera: true });
  two();
  expect(capturesHeld()).toEqual({ microphone: false, camera: false });
});

test('the small window rests on a side, inside the screen', () => {
  const b = miniBounds({ width: 400, height: 800 }, { width: 120, height: 180 }, { top: 40, bottom: 100, left: 0, right: 0 });
  expect(b).toEqual({ minX: 12, minY: 52, maxX: 268, maxY: 508 });
  expect(restAt({ x: 100, y: 300 }, { x: 0, y: 0 }, b)).toEqual({ x: 12, y: 300 });
  // A flick crosses the screen, and never past its edge.
  expect(restAt({ x: 100, y: 300 }, { x: 2000, y: 9000 }, b)).toEqual({ x: 268, y: 508 });
  // Where nothing fits (a tall keyboard on a short screen) it stays on screen.
  const tight = miniBounds({ width: 100, height: 200 }, { width: 120, height: 180 }, { top: 40, bottom: 100, left: 0, right: 0 });
  expect(tight.maxX).toBe(tight.minX);
  expect(clampTo(999, tight.minY, tight.maxY)).toBe(tight.minY);
});
