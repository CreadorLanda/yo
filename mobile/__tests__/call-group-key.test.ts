import { EventEmitter } from 'node:events';

import { afterEach, beforeEach, expect, jest, test } from 'bun:test';
import type { Room } from 'livekit-client';

import { GIVES_UP, secureGroupCall, type GroupCallState } from '@/data/call-group-key';

type Track = { isEncrypted: boolean; isDesired: boolean; setSubscribed: (on: boolean) => void };
type Phone = ReturnType<ReturnType<typeof sfu>['joins']>;

let t = 0;
beforeEach(() => {
  t = 0;
  jest.useFakeTimers();
});
afterEach(() => void jest.useRealTimers());
const run = async (ms: number) => {
  for (let i = 0; i < ms; i += 50) {
    t += 50;
    jest.advanceTimersByTime(50);
    for (let k = 0; k < 12; k++) await Promise.resolve();
  }
};

/** A room and who is in it. `old`: an app from before, which has no key in a group and says so. */
function sfu(can: (from: string, to: string) => boolean = () => true) {
  const all = new Map<string, { room: EventEmitter & { state: string; remoteParticipants: Map<string, { trackPublications: Map<string, Track> }> }; track: () => Track; deafUntil: number }>();
  const passed: string[] = [];
  const text = (b: Uint8Array) => String.fromCharCode(...b);
  const send = (from: string, bytes: Uint8Array, o: { topic?: string; destinationIdentities?: string[] }) => {
    passed.push(text(bytes));
    for (const [id, p] of all) if (id !== from && p.room.state === 'connected' && all.get(from)?.room.state === 'connected' && (!o.destinationIdentities || o.destinationIdentities.includes(id))) queueMicrotask(() => t < p.deafUntil ? undefined : p.room.emit('dataReceived', bytes, { identity: from }, 0, o.topic));
  };
  const enter = (id: string, encrypted: () => boolean, deaf: number) => {
    const pub = (): Track => ({ isEncrypted: encrypted(), isDesired: true, setSubscribed(on) { this.isDesired = on; } });
    const room = Object.assign(new EventEmitter(), {
      state: 'connected',
      remoteParticipants: new Map([...all].map(([who, p]) => [who, { trackPublications: new Map([['mic', p.track()]]) }])),
      localParticipant: { publishData: async (b: Uint8Array, o: object) => send(id, b, o) },
    });
    for (const p of all.values()) p.room.remoteParticipants.set(id, { trackPublications: new Map([['mic', pub()]]) });
    all.set(id, { room, track: pub, deafUntil: t + deaf });
    return { room, came: () => [...all].forEach(([who, p]) => who !== id && p.room.emit('participantConnected', { identity: id })) };
  };
  return {
    passed,
    leaves(id: string) {
      all.delete(id);
      for (const p of all.values()) {
        p.room.remoteParticipants.delete(id);
        p.room.emit('participantDisconnected', { identity: id });
      }
    },
    /** `deaf`: how long until they hear what is said, as one who has just come. `slow`: how long it takes to seal. */
    joins(id: string, { deaf = 0, slow = 0 } = {}) {
      let encrypts = true;
      const { room, came } = enter(id, () => encrypts, deaf);
      const it = { state: 'securing' as GroupCallState, key: null as string | null, uses: 'mine alone', states: [] as string[], told: 0, room, stop: () => {} };
      it.stop = secureGroupCall(room as unknown as Room, {
        call: 'c1',
        me: id,
        sealTo: async (who, words) => {
          if (!can(id, who)) throw new Error('no session');
          if (slow) await new Promise((done) => setTimeout(done, slow));
          return `sealed for ${who} by ${id}:${btoa(words)}`;
        },
        openFrom: async (who, box) => {
          const [head, body] = box.split(':');
          if (head !== `sealed for ${id} by ${who}`) throw new Error('not for me');
          return atob(body);
        },
        use: (key) => void (it.uses = key),
        changed: (state, key) => {
          Object.assign(it, { state, key });
          it.told += 1;
          if (it.states.at(-1) !== state) it.states.push(state);
          if (state === 'clear') {
            encrypts = false;
            // What it sends comes again, to be read.
            for (const [who, p] of all) if (who !== id) p.room.remoteParticipants.get(id)?.trackPublications.set('again', { isEncrypted: false, isDesired: true, setSubscribed() {} });
            for (const [who, p] of all) if (who !== id) p.room.emit('trackPublished');
          }
        },
        now: () => t,
      });
      came();
      return it;
    },
    joinsOld(id: string) {
      const { room, came } = enter(id, () => false);
      came();
      send(id, Uint8Array.from('none', (c) => c.charCodeAt(0)), { topic: 'zwo.call-key' });
      return room;
    },
  };
}
const same = (...phones: Phone[]) => {
  expect(phones.map((p) => p.state)).toEqual(phones.map(() => 'encrypted'));
  expect(new Set(phones.map((p) => p.key)).size).toBe(1);
  // What the screen speaks of is what the sound goes under.
  for (const p of phones) expect(p.uses).toBe(p.key!);
};

test('whoever calls has a key at once, and everybody who comes has the same one', async () => {
  const w = sfu();
  const ana = w.joins('ana');
  await run(1500);
  expect(ana.state).toBe('encrypted');
  const bia = w.joins('bia');
  await run(1500);
  same(ana, bia);
  const caio = w.joins('caio');
  await run(2500);
  same(ana, bia, caio);
  expect(ana.states).toEqual(['securing', 'encrypted']);
  // The server passed it on, and never saw it.
  for (const words of w.passed) expect(words.includes(ana.key!)).toBe(false);
});

test('several come in at the same moment, in any order, and end with one key', async () => {
  for (const ids of [['ana', 'bia', 'caio', 'dina'], ['dina', 'caio', 'bia', 'ana']]) {
    const w = sfu();
    const phones = ids.map((id) => w.joins(id));
    await run(12_000);
    same(...phones);
  }
});

test('whoever made it leaves, and the ones who stay give it to the next', async () => {
  const w = sfu();
  const [ana, bia] = [w.joins('ana'), w.joins('bia')];
  await run(8000);
  same(ana, bia);
  ana.stop();
  w.leaves('ana');
  const caio = w.joins('caio');
  await run(3000);
  same(bia, caio);
});

test('an app from before cannot have it: nobody uses one, and all of them know', async () => {
  const w = sfu();
  const [ana, bia] = [w.joins('ana'), w.joins('bia')];
  await run(8000);
  same(ana, bia);
  w.joinsOld('velho');
  await run(500);
  expect([ana.state, bia.state, ana.key]).toEqual(['clear', 'clear', null]);
  // And whoever comes after is told, also once the old one is gone.
  w.leaves('velho');
  const caio = w.joins('caio');
  await run(500);
  expect(caio.state).toBe('clear');
});

test('somebody who cannot be given it is not left hearing noise for ever', async () => {
  const w = sfu((from, to) => from !== 'eva' && to !== 'eva');
  const [ana, bia] = [w.joins('ana'), w.joins('bia')];
  await run(8000);
  const eva = w.joins('eva');
  await run(GIVES_UP - 3000);
  expect(ana.state).toBe('encrypted');
  expect(eva.key === null || eva.key !== ana.key).toBe(true);
  await run(6000);
  expect([ana.state, bia.state, eva.state]).toEqual(['clear', 'clear', 'clear']);
});

test('one session that is broken is no reason to stop: another person gives it', async () => {
  const w = sfu((from, to) => !(from === 'ana' && to === 'caio'));
  const [ana, bia] = [w.joins('ana'), w.joins('bia')];
  await run(8000);
  const caio = w.joins('caio');
  await run(4000);
  same(ana, bia, caio);
});

test('a network that falls for a while does not take the key away', async () => {
  const w = sfu();
  const [ana, bia] = [w.joins('ana'), w.joins('bia')];
  await run(8000);
  bia.room.state = 'reconnecting';
  await run(25_000);
  bia.room.state = 'connected';
  bia.room.emit('reconnected');
  await run(3000);
  same(ana, bia);
});

test('hanging up leaves nothing listening', () => {
  const ana = sfu().joins('ana');
  ana.stop();
  expect(ana.room.eventNames()).toEqual([]);
});

test('whoever comes and does not hear at once is not taken for somebody without the key', async () => {
  for (const deaf of [0, 100, 300, 500, 700, 1500]) {
    const w = sfu();
    const ana = w.joins('ana', { slow: 300 });
    await run(1500);
    const bia = w.joins('bia', { deaf, slow: 300 });
    await run(GIVES_UP + 5000);
    same(ana, bia);
    for (const p of [ana, bia]) p.stop();
  }
});

test('the call is told of a change, and not at every beat', async () => {
  const w = sfu();
  const [ana, bia] = [w.joins('ana'), w.joins('bia')];
  await run(12_000);
  same(ana, bia);
  const [told, said] = [ana.told, w.passed.length];
  await run(20_000);
  expect(ana.told).toBe(told);
  // Nor do two that have it go on answering each other.
  expect(w.passed.length).toBe(said);
});
