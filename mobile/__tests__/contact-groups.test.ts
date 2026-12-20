import { expect, test } from 'bun:test';

import type { GroupDTO, MemberRole } from '@/data/api/groups';
import { groupsInCommon, groupsToAddTo } from '@/data/contact-groups';

const ME = 'me';
const ANA = 'ana';

function group(id: string, members: [string, MemberRole][]): GroupDTO {
  return {
    id,
    title: id,
    created_by: ME,
    created_at: '2026-12-10T00:00:00Z',
    history_enabled: false,
    history_mode: 'full',
    history_limit: 0,
    member_count: members.length,
    members: members.map(([user_id, role]) => ({ user_id, role, display_name: user_id, joined_at: '' })),
    permissions: { text: 'member', stickers: 'member', audio: 'member', media: 'member', posting: 'member' },
  };
}

const groups = [
  group('admin-without-ana', [[ME, 'admin']]),
  group('admin-with-ana', [[ME, 'admin'], [ANA, 'member']]),
  group('member-without-ana', [[ME, 'member'], ['bob', 'admin']]),
  group('moderator-without-ana', [[ME, 'moderator'], ['bob', 'admin']]),
  group('member-with-ana', [[ME, 'member'], [ANA, 'admin']]),
];

test('groups in common are the ones the contact is in, not just the first few of mine (#512)', () => {
  expect(groupsInCommon(groups, ANA).map((g) => g.id)).toEqual(['admin-with-ana', 'member-with-ana']);
});

test('a contact can only be added to groups where I am admin and they are not in yet', () => {
  expect(groupsToAddTo(groups, ME, ANA).map((g) => g.id)).toEqual(['admin-without-ana']);
});

test('no members listed means nothing to offer and nothing in common', () => {
  const bare = { ...group('bare', []), members: undefined };
  expect(groupsToAddTo([bare], ME, ANA)).toEqual([]);
  expect(groupsInCommon([bare], ANA)).toEqual([]);
});
