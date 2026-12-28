import { expect, test } from 'bun:test';

test('the contact discovery switch saves its selected value', async () => {
  const source = await Bun.file('app/settings.tsx').text();

  expect(source).toContain('onValueChange={saveContactsVisibility}');
  expect(source).toContain('apiSaveOnboardingChoices({ contacts_visible: visible })');
  expect(source).toContain('disabled={!contactsPrefsLoaded || !isPublic}');
});

test('the last step of the sign-up leaves the calls alone, whatever its switch says (#810)', async () => {
  const source = await Bun.file('app/auth/permissions.tsx').text();
  const saved = source.match(/patchNotifPrefs\(\{([^}]*)\}\)/)?.[1] ?? '';
  expect(saved).toContain('messages: wants');
  expect(saved).not.toContain('calls');
});

test('leaving the notifications off does not take the phone away from the calls (#810)', async () => {
  const screen = await Bun.file(new URL('../app/auth/permissions.tsx', import.meta.url)).text();
  expect(screen).not.toContain('unregisterPushWithServer');
});
