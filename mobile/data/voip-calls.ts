import { router } from 'expo-router';
import { Platform } from 'react-native';

import { beginCall, endCall, getActiveCall, onActiveCallChange, patchCall } from '@/data/active-call';
import { declineCall } from '@/data/api/calls';
import { registerVoipToken } from '@/data/api/notifications';
import { whenAppEntered } from '@/data/app-entered';
import { bootstrapAuth, storedSession } from '@/data/auth-store';
import { declineFromNotification } from '@/data/decline-from-notification';
import { planVoipEvent, type VoipAction } from '@/data/voip-policy';
import {
  endVoipCall,
  getVoipToken,
  onVoipEvent,
  takePendingVoipEvents,
  voipCallsAvailable,
} from '@/modules/voip-calls';

/**
 * The iPhone's side of a call that rings with the app closed (#402).
 *
 * The native module reports the call to CallKit by itself, even before any of
 * this runs. What is left for JavaScript is what the person then did: answer
 * (join the call and show it), refuse (tell the server), hang up on the
 * system's screen (leave the call), and keeping the server's copy of this
 * phone's PushKit token current.
 *
 * Started from the entry file, because when a call is answered on the lock
 * screen of a phone whose app was not running there is no screen yet to start
 * anything from; the events wait in the native module until this listens.
 */
let started = false;

export function startVoipCalls(): void {
  if (started || Platform.OS !== 'ios' || !voipCallsAvailable) return;
  started = true;
  onVoipEvent((e) => void run(planVoipEvent(e)));
  // What happened before this was listening.
  for (const e of takePendingVoipEvents()) void run(planVoipEvent(e));
}

async function run(action: VoipAction | null): Promise<void> {
  if (!action) return;
  try {
    if (action.do === 'register') {
      if (await bootstrapAuth()) await registerVoipToken(action.token);
    } else if (action.do === 'decline') {
      // `storedSession`, here and below: the phone may be locked.
      await declineFromNotification(action.chatId, { signedIn: storedSession, decline: declineCall });
    } else if (action.do === 'open') {
      await answer(action);
    } else if (action.do === 'hangup') {
      if (getActiveCall()?.chatId === action.chatId) endCall();
      else hungUpEarly.add(action.chatId);
    } else if (action.do === 'audio') {
      tellWebRTC(action.on);
    }
  } catch (err) {
    console.warn('[voip] action failed:', err);
  }
}

/** Hung up while the answer was still being handled: do not join. */
const hungUpEarly = new Set<string>();

/**
 * Answered on the system's call screen, maybe with the phone locked and the app
 * not running. The call is joined here and not by its screen, which may not be
 * possible to open yet; the screen follows when the app is in.
 */
async function answer(call: { chatId: string; mode: 'voice' | 'video'; path: string }): Promise<void> {
  const { chatId, mode, path } = call;
  hungUpEarly.delete(chatId);
  const user = await storedSession();
  if (hungUpEarly.delete(chatId)) return;
  if (!user) {
    // Signed out: there is nobody to answer for, and the system would show a
    // call in progress with nothing in it.
    endVoipCall(chatId);
    return;
  }
  beginCall({ chatId, mode, incoming: true });
  patchCall(chatId, { onScreen: false });
  const forgetScreen = whenAppEntered(() => router.push(path as never));

  const stop = onActiveCallChange(() => {
    const now = getActiveCall();
    if (now?.chatId === chatId && !now.failure) return;
    stop();
    // Over, or it never connected: a screen opened later would call back into
    // a room that is empty by then.
    forgetScreen();
    endVoipCall(chatId);
    // With its screen showing, the reason stays there to be read.
    if (now?.chatId === chatId && !now.onScreen) endCall();
  });
}

/**
 * CallKit owns the audio of its calls: it turns it on after an answer and off
 * at the end, and WebRTC has to be told both or it may stay silent.
 */
function tellWebRTC(on: boolean): void {
  // Loaded only for a call: it pulls in WebRTC.
  const { RTCAudioSession } =
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@livekit/react-native-webrtc') as typeof import('@livekit/react-native-webrtc');
  if (on) RTCAudioSession.audioSessionDidActivate();
  else RTCAudioSession.audioSessionDidDeactivate();
}

/**
 * Give the server this phone's PushKit token. Called once the push token is
 * registered, because the server stores it on that device's row.
 */
export async function syncVoipToken(): Promise<void> {
  if (Platform.OS !== 'ios') return;
  const token = getVoipToken();
  if (!token) return;
  try {
    await registerVoipToken(token);
  } catch (err) {
    console.warn('[voip] token registration failed:', err);
  }
}
