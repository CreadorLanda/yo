import { requireNativeModule, type EventSubscription } from 'expo-modules-core';
import { AppRegistry, Platform } from 'react-native';

/**
 * Keeping a call alive while the app is not on screen.
 *
 * The two platforms need opposite things, which is why this is one module
 * with one API rather than a branch at the call site:
 *
 *  - **Android** has no exemption to grant. Since API 28 the microphone is
 *    cut off in the background, and since API 31 the process is frozen, and
 *    the only way out is a foreground service with a visible notification.
 *    `@livekit/react-native` declares the permission for one but ships no
 *    service, so pressing home during a call silenced it and then killed it.
 *  - **iOS** grants the exemption through `UIBackgroundModes` — already set —
 *    but only while audio is actually running. The work there is configuring
 *    the `AVAudioSession` for a call and holding it active across
 *    interruptions.
 *
 * `video` and the notification strings are Android's; iOS accepts and ignores
 * them. The strings are passed from here because a native module cannot read
 * the app's translations, and an English notification on a Portuguese phone
 * is exactly the kind of seam people notice.
 */
type CallKeepAliveModule = {
  isSupported(): boolean;
  /** Returns false when the platform refused. The call still works on screen. */
  start(video: boolean, title: string | null, body: string | null): boolean;
  stop(): void;
  /** Android, and only in a build from after it was made. */
  canWindow?(): boolean;
  setWindow?(on: boolean, width: number, height: number): void;
  addListener?(event: 'onWindow', heard: (e: { on: boolean }) => void): EventSubscription;
};

let native: CallKeepAliveModule | null = null;
try {
  native = requireNativeModule<CallKeepAliveModule>('CallKeepAlive');
} catch {
  // Expo Go, web, or a build made before this module existed. Every function
  // below degrades to what the app did previously — a call that works while
  // it is on screen — rather than throwing into a call screen.
  native = null;
}

// On Android the timers of the app stop when it is not in front, and a task that is
// on keeps them. This is that task: it does nothing, and the native side ends it.
if (Platform.OS === 'android') AppRegistry.registerHeadlessTask('ZwoCall', () => () => new Promise<void>(() => {}));

/**
 * Whether leaving the app leaves a small window of the call over the others, and
 * the shape of what is in it. Android: on an iPhone it is the view of the video
 * that does it.
 */
export function setCallWindow(on: boolean, shape: { width: number; height: number } = { width: 9, height: 16 }): void {
  try {
    native?.setWindow?.(on, Math.round(shape.width), Math.round(shape.height));
  } catch {
    // The notification of the call is there all the same.
  }
}

/** Told when the app becomes that window, and when it is whole again. */
export function onCallWindow(heard: (on: boolean) => void): () => void {
  const sub = native?.setWindow ? native.addListener?.('onWindow', (e) => heard(e.on)) : undefined;
  return () => sub?.remove();
}

export function isCallKeepAliveSupported(): boolean {
  return !!native?.isSupported();
}

export function startCallKeepAlive(opts: {
  video: boolean;
  title: string;
  body: string;
}): boolean {
  try {
    return native?.start(opts.video, opts.title, opts.body) ?? false;
  } catch {
    return false;
  }
}

export function stopCallKeepAlive(): void {
  try {
    native?.stop();
  } catch {
    // Nothing to stop. A teardown path is the worst place to raise.
  }
}
