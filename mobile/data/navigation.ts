import { router } from 'expo-router';

import { markAppEntered, markAppLeft } from './app-entered';
import { createStackNavigation } from './navigation-stack';
import type { SignupStep } from './signup-steps';

const stack = createStackNavigation(router);

/** Signed in, and whatever was waiting to open does so on top of the chat list. */
export function enterApp(): void {
  stack.enterApp();
  markAppEntered();
}

/** To the step of the sign-up that is still to be done. What waits to open goes on waiting. */
export function enterSignup(step: SignupStep): void {
  markAppLeft({ keep: true });
  stack.enterSignup(step);
}

export function leaveToOnboarding(): void {
  markAppLeft();
  stack.leaveToOnboarding();
}
