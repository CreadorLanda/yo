import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets, type Edge } from 'react-native-safe-area-context';

/**
 * Keeps a full-screen page clear of the status bar and the navigation bar.
 *
 * The native `SafeAreaView` measures how far the view itself overlaps them.
 * The story viewer and the camera slide up from the bottom of the screen.
 * While they slide, the view is still below the status bar, so the measured
 * top inset is 0. It was not always measured again once the slide ended, so
 * now and then the close button and the progress bar sat under the clock and
 * the battery icon, where they could hardly be tapped.
 *
 * This pads with the window's insets from the app's provider instead, which
 * do not change while a screen animates. `extraTop` adds a little room under
 * the status bar for screens whose top row should not touch it.
 */
export function ScreenSafeArea({
  edges = ['top', 'bottom'],
  extraTop = 0,
  style,
  pointerEvents,
  children,
}: {
  edges?: Edge[];
  extraTop?: number;
  style?: StyleProp<ViewStyle>;
  pointerEvents?: 'box-none' | 'none' | 'box-only' | 'auto';
  children?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  // Only the edges asked for: a zero on the others would override the
  // caller's own paddingHorizontal or paddingVertical.
  const pad: ViewStyle = {};
  if (edges.includes('top')) pad.paddingTop = insets.top + extraTop;
  if (edges.includes('bottom')) pad.paddingBottom = insets.bottom;
  if (edges.includes('left')) pad.paddingLeft = insets.left;
  if (edges.includes('right')) pad.paddingRight = insets.right;
  return (
    <View style={[style, pad]} pointerEvents={pointerEvents}>
      {children}
    </View>
  );
}
