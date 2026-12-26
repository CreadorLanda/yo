/** Lets the tests read the app's own modules here, where React Native itself is not installed. */
import { plugin } from 'bun';
import { Platform } from '../studio/shims/react-native.ts';

plugin({
  name: 'the-app',
  setup: (build) => void build.module('react-native', () => ({ exports: { Platform }, loader: 'object' })),
});
