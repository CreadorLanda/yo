import { expect, test } from 'bun:test';

import { mentionsInText } from '@/data/mention-policy';

test('only exact participant usernames are mentions', () => {
  expect(mentionsInText('hi @Alice, not @alicia or @unknown', ['@alice', 'alicia_friend'])).toEqual(['alice']);
  expect(mentionsInText('email@alice and @alice2', ['alice'])).toEqual([]);
  expect(mentionsInText('nickname @bestfriend', ['alice'])).toEqual([]);
  expect(mentionsInText('@alice @ALICE', ['alice'])).toEqual(['alice']);
});
