import type { SignupStep } from './signup-steps';

/**
 * Moving between the signed-out and signed-in halves of the app.
 *
 * `router.replace` swaps only the screen on top, so whatever sat beneath it
 * stays in the stack: back from the chat list went to the screen the person
 * had signed in from, and back after signing out reopened the chat list. Both
 * halves clear the stack first, so the screen they land on is the only one,
 * and back leaves the app.
 *
 * The router is passed in so the order of the calls, which is the whole
 * behaviour, can be tested without a navigator. data/navigation.ts binds it to
 * expo-router.
 */
export type StackRouter = {
  canDismiss: () => boolean;
  dismissAll: () => void;
  replace: (href: Landing) => void;
};
type Landing = '/(tabs)' | '/onboarding' | `/auth/${SignupStep}`;

export function createStackNavigation(router: StackRouter) {
  const land = (href: Landing) => {
    if (router.canDismiss()) router.dismissAll();
    router.replace(href);
  };
  return {
    /** Signed in: the chat list becomes the bottom of the stack. */
    enterApp: () => land('/(tabs)'),
    /** Signed in, with a sign-up to finish: nothing of the app is under it. */
    enterSignup: (step: SignupStep) => land(`/auth/${step}`),
    /** Signed out: the welcome screen becomes the bottom of the stack. */
    leaveToOnboarding: () => land('/onboarding'),
  };
}
