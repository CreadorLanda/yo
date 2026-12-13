import { router } from 'expo-router';

import { createStackNavigation } from './navigation-stack';

export const { enterApp, leaveToOnboarding } = createStackNavigation(router);
