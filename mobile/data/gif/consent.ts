import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';

/**
 * Whether this person lets the app ask the GIF provider for things (#751).
 *
 * Asking shows the provider the phone's network address and what is looked
 * for. Nothing else in a chat goes to another company, so the first time is a
 * question, for searching and for seeing one that someone sent alike. Kept on
 * the device, and asked again of whoever signs in next.
 */
const KEY = 'zwo.gifs.provider.v1';

let allowed = false;
let loaded: Promise<void> | null = null;
const listeners = new Set<() => void>();
const say = (on: boolean) => {
  if (allowed === on) return;
  allowed = on;
  listeners.forEach((l) => l());
};

/** Read what was answered, once. A phone that cannot say asks again. */
function load(): Promise<void> {
  loaded ??= SecureStore.getItemAsync(KEY).then((v) => say(v === '1'), () => {});
  return loaded;
}

export const getGifConsent = () => allowed;

export function useGifConsent(): boolean {
  return useSyncExternalStore((l) => {
    listeners.add(l);
    void load();
    return () => listeners.delete(l);
  }, getGifConsent);
}

export async function setGifConsent(on: boolean): Promise<void> {
  // What was stored must not come in afterwards and undo it.
  await load();
  say(on);
  await SecureStore.setItemAsync(KEY, on ? '1' : '0').catch(() => {});
}

export async function resetGifConsent(): Promise<void> {
  loaded = Promise.resolve();
  say(false);
  await SecureStore.deleteItemAsync(KEY).catch(() => {});
}
