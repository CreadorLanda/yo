import { requireNativeView, requireOptionalNativeModule } from 'expo';
import { Platform, type ColorValue, type NativeSyntheticEvent, type StyleProp, type ViewStyle } from 'react-native';
import type { ComponentType } from 'react';

/**
 * `icon` and `full`: pictures of the icon, as it is and filled in, by their address on the phone. Only their shape is used.
 * `title` may be empty, and `name` is for a screen reader.
 */
export type TabItem = { name: string; title: string; icon: string; full: string; badge?: string };

/**
 * The tab bar of the system (`UITabBar`), without the pages that usually come with it: ours stay in the pager, and go on
 * being swiped. On iOS 26 its mark is a drop of glass that goes with the finger, swells, bends what it passes over, and
 * settles where it is let go. No view of ours can draw that: it is the system that bends its own icons.
 */
export type ZwoTabBarProps = {
  items: TabItem[];
  selected: number;
  /** Another number each time that `selected` has to be put back, because a touch was not followed. */
  turn: number;
  tint: ColorValue;
  badgeTint: ColorValue;
  dark: boolean;
  /** Also for the one that is chosen already. */
  onPick: (e: NativeSyntheticEvent<{ index: number }>) => void;
  style?: StyleProp<ViewStyle>;
};

/** Null everywhere but on an iPhone, and in a build from before this module. */
export const ZwoTabBar: ComponentType<ZwoTabBarProps> | null =
  Platform.OS === 'ios' && requireOptionalNativeModule('ZwoTabBar') ? requireNativeView<ZwoTabBarProps>('ZwoTabBar') : null;
