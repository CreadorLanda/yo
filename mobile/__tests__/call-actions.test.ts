import { expect, test } from 'bun:test';

import { CALL_ACTIONS } from '@/data/call-actions';

/**
 * A person's profile and the chat header each drew their own call buttons, and
 * the two drifted: voice appeared twice on the profile (a button and a row),
 * the header drew voice with a house icon, and the fourth action squeezed the
 * labels until "Chamada de voz" rendered as "Chamada de v..." (#502).
 *
 * The buttons now come from one list, so these checks are about the list and
 * about the screens actually using it.
 */

const SCREENS = ['app/chat-info/[id].tsx', 'app/chat/[id].tsx'];

test('offers exactly one entry per call type', () => {
  const modes = CALL_ACTIONS.map((a) => a.mode);
  expect(modes).toEqual(['voice', 'video']);
  expect(new Set(modes).size).toBe(modes.length);
});

test('every icon matches its action, and none of them is a house', () => {
  expect(CALL_ACTIONS).toEqual([
    { mode: 'voice', icon: 'call-outline', labelKey: 'call.voice_call' },
    { mode: 'video', icon: 'videocam-outline', labelKey: 'call.video_call' },
  ]);
  for (const action of CALL_ACTIONS) {
    expect(action.icon).not.toBe('home');
  }
});

test('the labels exist in both languages', async () => {
  for (const locale of ['en', 'pt']) {
    const src = await Bun.file(`i18n/locales/${locale}.ts`).text();
    for (const action of CALL_ACTIONS) {
      const key = action.labelKey.split('.')[1];
      expect(src).toMatch(new RegExp(`^\\s{4}${key}: '`, 'm'));
    }
  }
});

test('both screens build their call buttons from the shared list', async () => {
  for (const file of SCREENS) {
    const src = await Bun.file(file).text();
    expect(src).toContain('CALL_ACTIONS.map(');
    // The house icon is what the bug looked like; nothing may reintroduce it.
    expect(src).not.toContain("name=\"home\"");
    expect(src).not.toContain("icon=\"home\"");
  }
});

test('the profile action labels may wrap instead of truncating', async () => {
  const src = await Bun.file('app/chat-info/[id].tsx').text();
  // One line at four buttons wide cut "Chamada de voz" to "Chamada de v...".
  expect(src).toMatch(/numberOfLines=\{2\}>\s*\{label\}/);
  expect(src).toMatch(/actionLabel: \{[^}]*textAlign: 'center'/);
});
