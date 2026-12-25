import { Keyboard, Platform } from 'react-native';
import { KeyboardController } from 'react-native-keyboard-controller';

/** The page is still drawing itself again after what was touched. */
const FIRST_MS = 120;
const AGAIN_MS = 160;
const TRIES = 4;

/**
 * Puts the cursor in a field and brings the keyboard up, from something that
 * was over it, like a menu.
 *
 * Android says no while the other window has the focus, and React Native does
 * not even ask for a field that already had the cursor: so it is asked again,
 * straight to the phone, until the keyboard is there.
 */
export function openKeyboard(field: () => { focus: () => void } | null | undefined) {
  const again = (left: number) => {
    if (!left || Keyboard.isVisible() || !field()) return;
    KeyboardController.setFocusTo('current');
    setTimeout(() => again(left - 1), AGAIN_MS);
  };
  setTimeout(() => {
    field()?.focus();
    if (Platform.OS === 'android') setTimeout(() => again(TRIES), AGAIN_MS);
  }, FIRST_MS);
}
