import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type ScrollViewProps, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { KeyboardAvoidingView, KeyboardGestureArea } from 'react-native-keyboard-controller';

/** The field the keyboard belongs to, so Android can tell whose it is dragging. */
export const FIELD_ID = 'chat-composer';

/** Dragging the list past the top of the keyboard takes it down with the finger. */
export function dragsKeyboard(os: string): NonNullable<ScrollViewProps['keyboardDismissMode']> {
  // An iPhone list does it by itself, Android goes through the area below, and
  // a web page has no keyboard of its own.
  return os === 'ios' ? 'interactive' : 'none';
}
export const THREAD_DRAG = dragsKeyboard(Platform.OS);

/** Moving the keyboard by hand came to Android with version 11. */
const byHand = () => Platform.OS === 'android' && Number(Platform.Version) >= 30;

/**
 * A conversation and its composer over the keyboard.
 *
 * The keyboard carries them as one block. Making room for it by padding laid
 * out every bubble again on each frame, which is where the stutter was; here
 * there is one layout at the end, out of sight, so the first messages can still
 * be reached. The wallpaper is behind and does not move.
 *
 * `inset` is the room the bar keeps for the home indicator: it stays under the
 * keyboard instead of shrinking, so the bar has the same height throughout.
 */
export function KeyboardLift({
  backdrop,
  inset,
  bar,
  style,
  children,
  ...rest
}: Omit<ViewProps, 'style'> & {
  backdrop: ReactNode;
  inset: number;
  /** Height of the composer: the finger takes the keyboard from its top edge. */
  bar: number;
  style?: StyleProp<ViewStyle>;
}) {
  const lift = (
    <KeyboardAvoidingView style={styles.fill} behavior="translate-with-padding" keyboardVerticalOffset={-inset}>
      {children}
    </KeyboardAvoidingView>
  );
  return (
    <Animated.View {...rest} style={[styles.fill, style]}>
      {backdrop}
      {byHand() ? (
        <KeyboardGestureArea style={styles.fill} interpolator="ios" offset={bar} textInputNativeID={FIELD_ID}>
          {lift}
        </KeyboardGestureArea>
      ) : (
        <View style={styles.fill}>{lift}</View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
