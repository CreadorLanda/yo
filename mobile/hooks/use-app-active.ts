import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

const listen = (changed: () => void) => {
  const sub = AppState.addEventListener('change', changed);
  return () => sub.remove();
};
/** The app is in front. An iPhone says `inactive` for a moment under a call or the notifications. */
const active = () => AppState.currentState !== 'background';

export const useAppActive = (): boolean => useSyncExternalStore(listen, active, () => true);
