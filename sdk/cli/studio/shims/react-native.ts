/**
 * The app's tokens (mobile/constants/theme.ts) ask one thing of React Native:
 * which typeface each system has. The Studio is a browser.
 */
export const Platform = { OS: 'web' as string, select: <T,>(of: Record<string, T>): T => of.web ?? of.default };
