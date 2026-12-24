import {
  Keyboard,
  Modal as RNModal,
  Platform,
  StyleSheet,
  View,
  type ModalProps,
  type ScrollViewProps,
} from 'react-native';

/**
 * Ways to put the keyboard away.
 *
 * An Android phone has the back gesture. An iPhone has nothing: a field that
 * takes several lines has no "done" key either, so the keyboard stayed up until
 * the screen was left. Everywhere something is written, these three hold:
 *
 *  - a tap on a part of the screen that does nothing else puts it away
 *    (`TAP_AWAY`, already around the app and inside `Modal` below);
 *  - dragging the list or the form puts it away on an iPhone (`DRAG_AWAY`);
 *  - a bar that sits on the keyboard keeps it (`KEEP_KEYBOARD`), so a tap that
 *    just misses a button does not close what is being written.
 */
export const DRAG_AWAY: ScrollViewProps['keyboardDismissMode'] = Platform.OS === 'ios' ? 'on-drag' : 'none';

export function closeKeyboard(): void {
  if (Keyboard.isVisible()) Keyboard.dismiss();
}

/** For the bar being written in: takes the taps nobody else wants. */
export const KEEP_KEYBOARD = { onStartShouldSetResponder: () => true };

/**
 * Asked only about a touch that no button, field or list wanted, and never
 * takes it: it closes the keyboard and lets go.
 */
function away(): boolean {
  closeKeyboard();
  return false;
}

/** For the view around a whole screen or window. */
export const TAP_AWAY = { onStartShouldSetResponder: away };

/**
 * React Native's `Modal`, for windows with something to write in. A window
 * keeps its touches to itself, so the `TAP_AWAY` around the app never hears them.
 */
export function Modal({ children, ...props }: ModalProps) {
  return (
    <RNModal {...props}>
      <View style={styles.fill} {...TAP_AWAY}>
        {children}
      </View>
    </RNModal>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
