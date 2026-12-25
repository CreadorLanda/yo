/** Lets the tests read the app's own modules here, where React Native is not installed. */
import { mock } from 'bun:test';
import { Platform } from '../studio/shims/react-native.ts';

void mock.module('react-native', () => ({ Platform }));
