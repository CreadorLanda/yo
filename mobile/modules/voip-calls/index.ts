import { requireNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

/** What native tells JavaScript about a call, as it arrives. */
export type VoipEvent = {
  name: 'answer' | 'decline' | 'hangup' | 'audio_on' | 'audio_off' | 'token';
  chat_id: string;
  mode: string;
  token: string;
};

type VoipCallsModule = {
  getVoipToken(): string | null;
  takePendingEvents(): VoipEvent[];
  dismissRinging(chatId: string): void;
  endCall(chatId: string): void;
  addListener(name: 'onVoipEvent', listener: (e: VoipEvent) => void): { remove(): void };
};

/**
 * The iPhone's native ringing (#402): PushKit and CallKit.
 *
 * Optional on purpose, like the Android one: a build made before this module
 * existed, Android, and the test runner have no native side, and none of them
 * should fail for it.
 */
let native: VoipCallsModule | null = null;
if (Platform.OS === 'ios') {
  try {
    native = requireNativeModule<VoipCallsModule>('VoipCalls');
  } catch {
    native = null;
  }
}

export const voipCallsAvailable = native != null;

export function getVoipToken(): string | null {
  try {
    return native?.getVoipToken() ?? null;
  } catch {
    return null;
  }
}

/** Events that came in before anything was listening. */
export function takePendingVoipEvents(): VoipEvent[] {
  try {
    return native?.takePendingEvents() ?? [];
  } catch {
    return [];
  }
}

export function onVoipEvent(listener: (e: VoipEvent) => void): () => void {
  try {
    const sub = native?.addListener('onVoipEvent', listener);
    return () => sub?.remove();
  } catch {
    return () => {};
  }
}

/** Stop the system call screen if it is still ringing: answered or ended elsewhere. */
export function dismissVoipRinging(chatId: string): void {
  try {
    native?.dismissRinging(chatId);
  } catch {
    // it rings out by itself after 45 s
  }
}

/** The call is over: take it off the system's call list. */
export function endVoipCall(chatId: string): void {
  try {
    native?.endCall(chatId);
  } catch {
    // the system drops a call that nobody reports as active
  }
}
