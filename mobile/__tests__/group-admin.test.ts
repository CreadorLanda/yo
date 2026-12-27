import { expect, mock, test } from 'bun:test';

/** Quem manda num grupo: só o papel de admin conta, e só o desta conta. */
let me: { id: string } | null = { id: 'eu' };
mock.module('@/data/auth-store', () => ({ getCurrentUser: () => me }));
mock.module('@/data/api/groups', () => ({ getGroup: async () => null, listGroups: async () => [], patchGroup: async () => null }));
const { isGroupAdmin } = await import('@/data/group-store');

const group = (role: string) => ({ members: [{ id: 'ana', role: 'admin' }, { id: 'eu', role }] }) as never;

test('admin é admin; moderador e membro não', () => {
  expect(isGroupAdmin(group('admin'))).toBe(true);
  expect(isGroupAdmin(group('moderator'))).toBe(false);
  expect(isGroupAdmin(group('member'))).toBe(false);
});

test('um grupo por conhecer, ou sem sessão, não dá poder a ninguém', () => {
  expect(isGroupAdmin(undefined)).toBe(false);
  me = null;
  expect(isGroupAdmin(group('admin'))).toBe(false);
});
