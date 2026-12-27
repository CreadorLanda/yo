import { expect, mock, test } from 'bun:test';

type User = { id: string; display_name: string; verification?: string };
let here: User | null = { id: 'cleidy', display_name: 'Cleidy', verification: 'none' };
let there: User | Error = { id: 'cleidy', display_name: 'From before', verification: 'verified' };
let meanwhile = () => {};
mock.module('../data/auth-store', () => ({
  getCurrentUser: () => here,
  setUser: async (user: User) => void (here = user),
  useCurrentUser: () => here,
}));
mock.module('../data/api/users', () => ({
  me: async () => {
    meanwhile();
    if (there instanceof Error) throw there;
    return there;
  },
  patchMe: async () => there,
}));
mock.module('../data/api/media', () => ({ uploadMedia: async () => ({}) }));
mock.module('../data/story-store', () => ({ setOwnStoriesAvatarLocal: () => {} }));
const { refreshOwnBadge } = await import('../data/profile-store');

test('a badge that was given after signing in is seen by whoever has it', async () => {
  await refreshOwnBadge();
  // Only the badge: a name that was just changed here is not put back.
  expect(here).toEqual({ id: 'cleidy', display_name: 'Cleidy', verification: 'verified' });
  there = { id: 'cleidy', display_name: 'Cleidy', verification: 'none' };
  await refreshOwnBadge();
  expect(here?.verification).toBe('none');
});

test('no network, or another person by the time that it answers, changes nothing', async () => {
  there = new Error('offline');
  await refreshOwnBadge();
  expect(here?.verification).toBe('none');
  there = { id: 'cleidy', display_name: 'Cleidy', verification: 'verified' };
  meanwhile = () => void (here = { id: 'somebody-else', display_name: 'S' });
  await refreshOwnBadge();
  expect(here).toEqual({ id: 'somebody-else', display_name: 'S' });
});
