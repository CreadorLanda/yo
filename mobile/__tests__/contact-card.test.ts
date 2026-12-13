import { describe, expect, test } from 'bun:test';

import { contactCard, contactCardRoute } from '@/data/contact-card';

describe('contact cards (#563)', () => {
  test('carry the bare username and fall back to it for the name', () => {
    expect(contactCard({ name: ' Bia ', username: '@bia_poll' })).toEqual({
      kind: 'contact',
      name: 'Bia',
      detail: 'bia_poll',
    });
    expect(contactCard({ name: '', username: 'ana', avatarUri: 'https://x/a.jpg' })).toEqual({
      kind: 'contact',
      name: 'ana',
      detail: 'ana',
      avatarUri: 'https://x/a.jpg',
    });
  });

  test('open the person\'s profile, or nothing when there is no username', () => {
    expect(contactCardRoute({ detail: 'Bia_Poll' })).toBe('/u/bia_poll');
    expect(contactCardRoute({ detail: '@ana' })).toBe('/u/ana');
    expect(contactCardRoute({ detail: '+351 912 345 678' })).toBeNull();
    expect(contactCardRoute({ detail: '' })).toBeNull();
    expect(contactCardRoute({})).toBeNull();
  });
});
