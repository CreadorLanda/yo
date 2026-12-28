import { expect, test } from 'bun:test';

import { createStackNavigation, type StackRouter } from '@/data/navigation-stack';

function fakeRouter(canDismiss: boolean) {
  const calls: string[] = [];
  const router: StackRouter = {
    canDismiss: () => canDismiss,
    dismissAll: () => calls.push('dismissAll'),
    replace: (href) => calls.push(`replace ${href}`),
  };
  return { router, calls };
}

test('signing in clears the stack, then lands on the chat list (#300)', () => {
  const { router, calls } = fakeRouter(true);
  createStackNavigation(router).enterApp();
  expect(calls).toEqual(['dismissAll', 'replace /(tabs)']);
});

test('signing out clears the stack, then lands on the welcome screen', () => {
  const { router, calls } = fakeRouter(true);
  createStackNavigation(router).leaveToOnboarding();
  expect(calls).toEqual(['dismissAll', 'replace /onboarding']);
});

test('a sign-up to finish has nothing of the app under it (#813)', () => {
  const { router, calls } = fakeRouter(true);
  createStackNavigation(router).enterSignup('username');
  expect(calls).toEqual(['dismissAll', 'replace /auth/username']);
});

test('with nothing to dismiss it only replaces, and never dismisses an empty stack', () => {
  const { router, calls } = fakeRouter(false);
  createStackNavigation(router).enterApp();
  expect(calls).toEqual(['replace /(tabs)']);
});

test('the chat list is the anchor, so a screen opened directly has it beneath', async () => {
  const layout = await Bun.file('app/_layout.tsx').text();
  expect(layout).toMatch(/anchor:\s*'\(tabs\)'/);
  expect(layout).not.toMatch(/anchor:\s*'onboarding'/);
});

test('every sign-in and sign-out path goes through the helpers', async () => {
  for (const file of ['app/auth/verify.tsx', 'app/auth/permissions.tsx']) {
    const src = await Bun.file(file).text();
    expect(src).toContain('enterApp()');
    expect(src).not.toContain("router.replace('/(tabs)')");
  }
  // Signing out and deleting the account, and changing the number.
  for (const file of ['data/leave-account.ts', 'app/change-phone.tsx']) {
    expect(await Bun.file(file).text()).toContain('leaveToOnboarding()');
  }
  for (const file of ['app/settings.tsx', 'data/leave-account.ts', 'app/change-phone.tsx']) {
    expect(await Bun.file(file).text()).not.toContain("router.replace('/onboarding')");
  }
});

test('the boot path uses the helpers too, so a cold start from a link ends with one screen (#300)', async () => {
  const layout = await Bun.file('app/_layout.tsx').text();
  const boot = layout.slice(layout.indexOf('Promise.all([bootstrapAuth()'), layout.indexOf('setBooted(true)'));
  expect(boot).toContain('enterApp()');
  expect(boot.match(/leaveToOnboarding\(\)/g)).toHaveLength(2);
  expect(boot).not.toContain("router.replace('/onboarding')");
  expect(boot).not.toContain("router.replace('/(tabs)')");
});

test('a cold start from a deep link: both screens are dismissed before the landing one', () => {
  // The stack on a cold start from a link is [(tabs), link]; the helper must
  // clear both, whichever way boot resolves.
  for (const land of ['enterApp', 'leaveToOnboarding'] as const) {
    const calls: string[] = [];
    const nav = createStackNavigation({
      canDismiss: () => true,
      dismissAll: () => calls.push('dismissAll'),
      replace: (href) => calls.push(`replace ${href}`),
    });
    nav[land]();
    expect(calls[0]).toBe('dismissAll');
    expect(calls).toHaveLength(2);
  }
});
