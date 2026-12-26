import { requireOptionalNativeModule } from 'expo';
import type { GlassViewProps } from 'expo-glass-effect';
import type { ComponentType } from 'react';
import { Platform } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

type Native = typeof import('expo-glass-effect');

// The module is asked for before the package is loaded: a build made before it was added has none, and there
// loading the package would end in an error instead of the glass that the app draws by itself.
function load(): ComponentType<GlassViewProps> | null {
  if (Platform.OS !== 'ios' || !requireOptionalNativeModule('ExpoGlassEffect')) return null;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const glass = require('expo-glass-effect') as Native;
  return glass.isLiquidGlassAvailable() && glass.isGlassEffectAPIAvailable() ? glass.GlassView : null;
}

const Glass = load();

/** Whether this phone draws the glass of iOS 26 itself. It does not change while the app is open. */
export const appleGlass = Glass !== null;

/**
 * The system's own Liquid Glass (iOS 26): it bends what goes by behind it, lights its edge and casts its own
 * shadow, so what lies on it brings no colour, border, rim or shadow, and nothing over it clips.
 *
 * Only where `appleGlass` is true; everywhere else `GlassSurface` is the glass. Never fade it or a parent of it
 * to an opacity of 0: the system then stops drawing it. `isInteractive` is for a button alone, which swells and
 * lights under the finger.
 */
export function AppleGlass(props: Omit<GlassViewProps, 'colorScheme'>) {
  const { isDark } = useTheme();
  return Glass ? <Glass glassEffectStyle="regular" colorScheme={isDark ? 'dark' : 'light'} {...props} /> : null;
}
