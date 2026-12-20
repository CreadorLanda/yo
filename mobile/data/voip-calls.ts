import { router } from 'expo-router';
import { Platform } from 'react-native';

import { declineCall } from '@/data/api/calls';
import { registerVoipToken } from '@/data/api/notifications';
import { bootstrapAuth } from '@/data/auth-store';
import { declineFromNotification } from '@/data/decline-from-notification';
import { planVoipEvent, type VoipAction } from '@/data/voip-policy';
import { getVoipToken, onVoipEvent, takePendingVoipEvents, voipCallsAvailable } from '@/modules/voip-calls';

/**
 * The iPhone's side of a call that rings with the app closed (#402).
 *
 * The native module reports the call to CallKit by itself, even before any of
 * this runs. What is left for JavaScript is what the person then did: answer
 * (open the call), refuse (tell the server), and keeping the server's copy of
 * this phone's PushKit token current.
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
      await declineFromNotification(action.chatId, { signedIn: bootstrapAuth, decline: declineCall });
    } else if (action.do === 'open') {
      // Signed out: there is nobody to answer for; the system call just ends.
      if (await bootstrapAuth()) router.push(action.path as never);
    }
  } catch (err) {
    console.warn('[voip] action failed:', err);
  }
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
