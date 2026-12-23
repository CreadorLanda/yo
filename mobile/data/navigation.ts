import { router } from 'expo-router';

import { markAppEntered, markAppLeft } from './app-entered';
import { createStackNavigation } from './navigation-stack';

const stack = createStackNavigation(router);

/** Signed in, and whatever was waiting to open does so on top of the chat list. */
export function enterApp(): void {
  stack.enterApp();
  markAppEntered();
}

export function leaveToOnboarding(): void {
  markAppLeft();
  stack.leaveToOnboarding();
}
