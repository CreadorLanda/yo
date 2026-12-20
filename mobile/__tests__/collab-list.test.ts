import { beforeEach, expect, test } from 'bun:test';

import type { StoryCollabDTO } from '@/data/api/stories';
import { createCollabList } from '@/data/collab-list';

// The list over fake answers: each request waits until the test settles it,
// so a sign-out can happen while it is in flight.
const inFlight: ((v: unknown) => void)[] = [];
const request = <T>() => new Promise<T>((resolve) => inFlight.push(resolve as (v: unknown) => void));
const settle = async (value: unknown) => {
  inFlight.shift()!(value);
  await new Promise((r) => setTimeout(r, 0));
};

const collab = (id: string, extra: Partial<StoryCollabDTO> = {}): StoryCollabDTO => ({
  id,
  owner_id: 'owner-a',
  title: id,
  visibility: 'contacts',
  expires_at: '2026-12-15T00:00:00Z',
  created_at: '2026-12-14T00:00:00Z',
  is_owner: true,
  contributors: [],
  ...extra,
});

let feedReads = 0;
let list: ReturnType<typeof createCollabList>;

beforeEach(() => {
  inFlight.length = 0;
  feedReads = 0;
  list = createCollabList(
    {
      list: () => request(),
      create: () => request(),
      addMembers: () => request(),
      accept: () => request(),
      removeMember: () => request(),
      end: () => request(),
    },
    () => {
      feedReads += 1;
    },
  );
});

test('a list read for the account that signed out does not land in the next one', async () => {
  const reading = list.refresh();
  list.reset(); // account A signs out, B signs in
  await settle([collab('only-for-a')]);
  await reading;
  expect(list.current()).toEqual([]);
  expect(list.loaded()).toBe(false);

  // B's own read still works.
  const again = list.refresh();
  await settle([collab('for-b')]);
  await again;
  expect(list.current().map((c) => c.id)).toEqual(['for-b']);
});

test('changes answered after a sign-out are dropped', async () => {
  const load = list.refresh();
  await settle([collab('x')]);
  await load;

  const creating = list.start('nova', ['u1']);
  const inviting = list.invite('x', ['u2']);
  const accepting = list.accept('x');
  const removing = list.remove('x', 'u2', false);
  const ending = list.end('x');
  list.reset();
  await settle(collab('new-for-a'));
  await settle(collab('x', { title: 'invited' }));
  await settle(collab('x', { invited: false }));
  await settle(undefined);
  await settle(undefined);

  expect(await creating).toBeNull();
  await inviting;
  expect(await accepting).toBe(false);
  await removing;
  await ending;
  expect(list.current()).toEqual([]);
  expect(feedReads).toBe(0);
});

test('within one session the answers are applied', async () => {
  const load = list.refresh();
  await settle([collab('x', { invited: true, is_owner: false })]);
  await load;

  const accepting = list.accept('x');
  await settle(collab('x', { invited: false, is_owner: false }));
  expect(await accepting).toBe(true);
  expect(list.current()[0].invited).toBe(false);
  expect(feedReads).toBe(1);

  const declining = list.remove('x', 'me', true);
  await settle(undefined);
  await declining;
  expect(list.current()).toEqual([]);
});

test('a collab leaves the list when it ends, with its invite badge', async () => {
  const load = list.refresh();
  await settle([
    collab('ends-first', { expires_at: '2026-12-20T10:00:00Z', invited: true }),
    collab('ends-later', { expires_at: '2026-12-20T18:00:00Z' }),
  ]);
  await load;
  expect(list.nextExpiry()).toBe(Date.parse('2026-12-20T10:00:00Z'));

  let changes = 0;
  list.subscribe(() => changes++);
  expect(list.dropExpired(Date.parse('2026-12-20T09:59:00Z'))).toBe(false);
  expect(changes).toBe(0);

  expect(list.dropExpired(Date.parse('2026-12-20T10:00:00Z'))).toBe(true);
  expect(list.current().map((c) => c.id)).toEqual(['ends-later']);
  expect(list.current().filter((c) => c.invited)).toEqual([]);
  expect(changes).toBe(1);
  expect(list.nextExpiry()).toBe(Date.parse('2026-12-20T18:00:00Z'));

  list.dropExpired(Date.parse('2026-12-21T00:00:00Z'));
  expect(list.current()).toEqual([]);
  expect(list.nextExpiry()).toBeNull();
});
