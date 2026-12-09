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
  const settings = await Bun.file('app/settings.tsx').text();
  expect(settings).toContain('leaveToOnboarding()');
  expect(settings).not.toContain("router.replace('/onboarding')");
});
