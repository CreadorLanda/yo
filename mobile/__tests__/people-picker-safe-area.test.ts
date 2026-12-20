import { expect, test } from 'bun:test';

/**
 * The add-people drawer has to clear the system bars (#505).
 *
 * Two things were wrong. The drawer read the app's `SafeAreaProvider`, which
 * the root layout deliberately places *below* the ongoing-call bar so screens
 * do not count the status bar twice. The drawer is a Modal — its own window,
 * full height — so that shifted provider told it the status bar was 0px tall
 * and the title, close and Done controls drew under the clock. And it only
 * padded `top`, so in landscape the notch (left/right) and the gesture bar
 * (bottom) were ignored.
 *
 * The drawer must measure its own window and pad every edge.
 */

const PICKER = 'components/ui/people-picker.tsx';

test('the drawer measures the modal window instead of the app provider', async () => {
  const src = await Bun.file(PICKER).text();

  // A new provider inside the Modal owns the insets for the drawer.
  expect(src).toContain("import { SafeAreaProvider } from 'react-native-safe-area-context'");
  expect(src).toMatch(/<Modal[\s\S]*?<SafeAreaProvider[\s\S]*?<ScreenSafeArea/);
});

test('every safe-area edge is padded, including landscape and the gesture bar', async () => {
  const src = await Bun.file(PICKER).text();

  expect(src).toContain("edges={['top', 'bottom', 'left', 'right']}");
  expect(src).not.toContain("edges={['top']}");
});
