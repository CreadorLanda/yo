import { AppRegistry } from 'react-native';
import * as TaskManager from 'expo-task-manager';

import { declineCall } from '@/data/api/calls';
import { bootstrapAuth } from '@/data/auth-store';
import { declineFromNotification } from '@/data/decline-from-notification';
import { presentInboxNotification, type InboxPush } from '@/data/inbox-notification';
import { presentMessageNotification, type MessagePushData } from '@/data/notification-builder';
import { syncThread } from '@/data/thread-sync';
import { startVoipCalls } from '@/data/voip-calls';
import { cancelIncomingCallRing } from '@/modules/incoming-call';

/**
 * Work that runs with no screen: a push arriving while the app is closed.
 *
 * This file is imported by `index.js`, the app's entry, so it runs as soon as
 * the JavaScript bundle loads — before, and without, any React component.
 * That is the whole point of it. Both APIs below only work if they are set up
 * in the global scope of the bundle: when Android starts the app for a push,
 * it runs the bundle and then looks the task up by name, and a task that is
 * defined later, inside a component's effect, does not exist yet. The message
 * handler used to be defined in the root layout's effect, so a message that
 * arrived while the app was closed found no handler and showed nothing.
 */

// iPhone calls that ring with the app closed: listen from the moment the bundle
// loads, since an answer from the lock screen can arrive before any screen.
startVoipCalls();

/** Must match what `registerTaskAsync` is given. */
export const MESSAGE_TASK = 'yo.notifications.message';

/** Must match `DeclineCallService` in the native incoming-call module. */
export const DECLINE_CALL_TASK = 'ZwoDeclineCall';

/**
 * Message pushes are data-only: the server cannot read an encrypted message,
 * so the notification is built here, after decrypting.
 */
TaskManager.defineTask(MESSAGE_TASK, async ({ data, error }) => {
  if (error) return;
  const payload = (data as { notification?: { data?: MessagePushData } })?.notification?.data;
  if (!payload) return;
  // The caller gave up while this phone rings with the app closed.
  if (payload.type === 'call.ended') {
    if (payload.chat_id) cancelIncomingCallRing(payload.chat_id);
    return;
  }
  if (payload.type === 'inbox.message') {
    await presentInboxNotification(payload as InboxPush);
    return;
  }
  await presentMessageNotification(payload);
  // The notification first, then the message itself, so the chat opens with it.
  if (payload.type === 'message.new' && payload.chat_id) {
    await syncThread(payload.chat_id).catch(() => {});
  }
});

/**
 * "Decline" on the ringing notification, with the app closed.
 *
 * The native service stops the ring and starts this task; the session is in
 * secure storage, which only JavaScript can read, so the request to the server
 * is made here. Declining says no explicitly, which the caller sees, instead of
 * the call ringing out.
 */
AppRegistry.registerHeadlessTask(DECLINE_CALL_TASK, () => async (data: { chatId?: string }) =>
  declineFromNotification(data?.chatId, { signedIn: bootstrapAuth, decline: declineCall }),
);
