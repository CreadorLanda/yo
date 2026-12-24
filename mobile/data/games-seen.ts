import * as SecureStore from 'expo-secure-store';

/** Kept on the device, and not per account: whoever holds the phone has seen that the corner can be pulled. */
const SWUNG_KEY = 'zwo.games.corner.v1';

let asked: Promise<boolean> | null = null;

/** True once per device: the corner of the games swings then, and never again. */
export async function takeFirstSwing(): Promise<boolean> {
  if (asked) {
    await asked;
    return false;
  }
  asked = (async () => {
    try {
      if (await SecureStore.getItemAsync(SWUNG_KEY)) return false;
      await SecureStore.setItemAsync(SWUNG_KEY, '1');
      return true;
    } catch {
      // Without storage it would swing every time.
      return false;
    }
  })();
  return asked;
}
