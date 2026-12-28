import { afterEach, beforeEach, expect, jest, test } from 'bun:test';

import { ALONE_MS, ELSEWHERE_MS, SETTLE_MS, watchAlone } from '@/data/call-alone';

/** A room as the library has it, with what it does when a connection begins again. */
function room(...ids: string[]) {
  const heard = new Map<string, Set<(reason?: number) => void>>();
  const it = {
    state: 'connected',
    remoteParticipants: new Map<string, unknown>(ids.map((i) => [i, {}])),
    on: (e: string, f: (reason?: number) => void) => void (heard.get(e) ?? heard.set(e, new Set()).get(e)!).add(f),
    off: (e: string, f: (reason?: number) => void) => void heard.get(e)?.delete(f),
    tell: (e: string, reason?: number) => [...(heard.get(e) ?? [])].forEach((f) => f(reason)),
    goes(id: string) {
      it.remoteParticipants.delete(id);
      it.tell('participantDisconnected');
    },
    comes(id: string) {
      it.remoteParticipants.set(id, {});
      it.tell('participantConnected');
    },
    is(state: string) {
      it.state = state;
      it.tell('connectionStateChanged');
    },
    /** Room.handleDisconnect: everybody out, the state, and only then the reason. */
    closes(reason?: number) {
      for (const id of [...it.remoteParticipants.keys()]) it.goes(id);
      it.is('disconnected');
      it.tell('disconnected', reason);
    },
    /** Room.handleRestarting: everybody goes out of the list first, and only then does it say why. */
    restarts() {
      for (const id of [...it.remoteParticipants.keys()]) it.goes(id);
      it.is('reconnecting');
    },
    listening: () => [...heard.values()].reduce((n, s) => n + s.size, 0),
  };
  return it;
}

function watched(r: ReturnType<typeof room>, tellsLeft = true) {
  const said: string[] = [];
  const watch = watchAlone(r, {
    tellsLeft,
    onWaiting: (w) => said.push(w ? 'waiting' : 'back'),
    onOver: (lost) => said.push(lost ? 'lost' : 'over'),
    onMoved: () => said.push('moved'),
  });
  return { watch, said };
}

beforeEach(() => void jest.useFakeTimers());
afterEach(() => void jest.useRealTimers());

test('nobody has answered yet: being alone is not the end', () => {
  const r = room();
  const { said } = watched(r);
  r.is('connected');
  jest.advanceTimersByTime(10 * ALONE_MS);
  expect(said).toEqual([]);
});

test('our own connection begins again, and the call goes on', () => {
  for (const tells of [true, false]) {
    const r = room('bia');
    const { said } = watched(r, tells);
    r.restarts();
    jest.advanceTimersByTime(20_000);
    r.is('connected');
    r.comes('bia');
    jest.advanceTimersByTime(10 * ALONE_MS);
    expect(said.at(-1)).toBe('back');
    expect(said).not.toContain('over');
    expect(said).not.toContain('lost');
  }
});

test('our own connection does not come back', () => {
  const r = room('bia');
  const { said } = watched(r);
  r.restarts();
  r.closes();
  expect(said.at(-1)).toBe('lost');
});

test('the other one hangs up: it ends at once, whichever is heard first', () => {
  for (const first of ['server', 'room']) {
    const r = room('bia');
    const { watch, said } = watched(r);
    if (first === 'server') watch.left('bia');
    r.goes('bia');
    if (first === 'room') watch.left('bia');
    expect(said.filter((s) => s !== 'waiting')).toEqual(['over']);
    expect(r.listening()).toBe(0);
  }
});

test('the other one falls: they are waited for, and then it ends', () => {
  const r = room('bia');
  const { said } = watched(r);
  r.goes('bia');
  jest.advanceTimersByTime(ALONE_MS - 1);
  expect(said).toEqual(['waiting']);
  jest.advanceTimersByTime(1);
  expect(said).toEqual(['waiting', 'lost']);
});

test('the other one falls and comes back', () => {
  const r = room('bia');
  const { watch, said } = watched(r);
  r.goes('bia');
  jest.advanceTimersByTime(ALONE_MS - 1);
  r.comes('bia');
  jest.advanceTimersByTime(10 * ALONE_MS);
  expect(said).toEqual(['waiting', 'back']);
  watch.left('bia');
  r.goes('bia');
  expect(said.at(-1)).toBe('over');
});

test('in a group one falls and the last one hangs up: whoever fell is waited for', () => {
  const r = room('bia', 'caio');
  const { watch, said } = watched(r);
  r.goes('bia');
  expect(said).toEqual([]);
  watch.left('caio');
  r.goes('caio');
  expect(said).toEqual(['waiting']);
  // The server gives them up.
  watch.left('bia');
  expect(said).toEqual(['waiting', 'over']);
});

test('a server from before says nothing: alone is the end, as it was', () => {
  const r = room('bia');
  const { said } = watched(r, false);
  r.goes('bia');
  jest.advanceTimersByTime(SETTLE_MS);
  expect(said).toEqual(['over']);
});

test('after the call was left here, nothing more is said', () => {
  const r = room('bia');
  const { watch, said } = watched(r);
  watch.stop();
  r.closes();
  jest.advanceTimersByTime(10 * ALONE_MS);
  expect(said).toEqual([]);
});

test('this person goes on with the call on another device: nobody hung up', () => {
  const r = room('bia');
  const { said } = watched(r);
  r.closes(2);
  expect(said.filter((s) => s !== 'waiting')).toEqual(['moved']);
  expect(r.listening()).toBe(0);
});

test('the other one goes on from another device: the first one hanging up does not end the call', () => {
  const r = room('bia');
  const { watch, said } = watched(r);
  r.goes('bia');
  r.comes('bia');
  watch.left('bia');
  jest.advanceTimersByTime(10 * ALONE_MS);
  expect(said).toEqual(['waiting', 'back']);
  // And they are waited for again, as anybody whose connection falls.
  r.goes('bia');
  jest.advanceTimersByTime(ELSEWHERE_MS);
  expect(said.at(-1)).toBe('waiting');
});
