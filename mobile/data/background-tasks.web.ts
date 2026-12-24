/**
 * A browser has no pushes that start the app without a screen, and
 * react-native-web has no `registerHeadlessTask`: calling it threw before the
 * first screen was drawn. Only the names exist here.
 */
export const MESSAGE_TASK = 'yo.notifications.message';
export const DECLINE_CALL_TASK = 'ZwoDeclineCall';
