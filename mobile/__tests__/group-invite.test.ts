import { describe, expect, test } from 'bun:test';

import { currentInvite, inviteTtlKey, inviteUrl, INVITE_TTLS } from '@/data/group-invite';
import { routeForUrl } from '@/data/official-link-route';

describe('group invite links (#565)', () => {
  test('the URL carries the code, not the group', () => {
    expect(inviteUrl('aB3_x-9QwErTy0Zk', 'yo.example')).toBe('https://yo.example/i/aB3_x-9QwErTy0Zk');
    expect(inviteUrl('aB3_x-9QwErTy0Zk', '')).toBe('zwosocial://i/aB3_x-9QwErTy0Zk');
  });

  test('every expiry on offer has a label', () => {
    expect(INVITE_TTLS.map(inviteTtlKey)).toEqual([
      'group_invite.ttl_hour',
      'group_invite.ttl_day',
      'group_invite.ttl_week',
      'group_invite.ttl_never',
    ]);
  });

  test('the current link is the newest one still working', () => {
    const now = Date.parse('2026-12-12T10:00:00Z');
    const list = [
      { code: 'old', created_at: '2026-12-10T10:00:00Z', expires_at: null },
      { code: 'expired', created_at: '2026-12-12T08:00:00Z', expires_at: '2026-12-12T09:00:00Z' },
      { code: 'new', created_at: '2026-12-11T10:00:00Z', expires_at: '2026-12-13T10:00:00Z' },
    ];
    expect(currentInvite(list, now)?.code).toBe('new');
    expect(currentInvite([list[1]], now)).toBeNull();
  });

  test('our links open in the app, keeping the code\'s case', () => {
    const hosts = ['yo.example'];
    expect(routeForUrl('https://yo.example/i/aB3_x-9QwErTy0Zk', hosts)).toBe('/i/aB3_x-9QwErTy0Zk');
    expect(routeForUrl('zwosocial://i/aB3_x-9QwErTy0Zk', hosts)).toBe('/i/aB3_x-9QwErTy0Zk');
    expect(routeForUrl('zwosocial://u/Bia_Poll', hosts)).toBe('/u/bia_poll');
    expect(routeForUrl('https://other.example/i/abc', hosts)).toBeNull();
    // A channel link has its own screen since #349.
    expect(routeForUrl('zwosocial://c/news', hosts)).toBe('/channel-link/news');
    expect(routeForUrl('zwosocial://zz/news', hosts)).toBeNull();
    expect(routeForUrl(null, hosts)).toBeNull();
  });
});
