import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { AppState, Platform } from 'react-native';

import { Palette } from '@/constants/theme';
import { quietLivePush } from '@/data/active-live';
import { markRead } from '@/data/api/messages';
import { bootstrapChatPrefs, getChatPrefs } from '@/data/chat-prefs';
import { isRevealed } from '@/data/chat-lock';
import { whenAppEntered } from '@/data/app-entered';
import { bootstrapAuth } from '@/data/auth-store';
import { markChatRead } from '@/data/chat-store';
import {
  buildMessageNotice,
  getOpenChat,
  presentMessageNotification,
  type MessagePushData,
} from '@/data/notification-builder';
import { noteMiniChatMessage, showMessageBanner } from '@/data/in-app-banner';
import { dismissLiveInvite } from '@/data/live-room';
import { sendQuickReply } from '@/data/quick-reply';
import { t } from '@/i18n';
import {
  registerPushDevice,
  unregisterPushDevice,
  type NotifPlatform,
} from '@/data/api/notifications';
import { activityLink, activityRoute, creationPushRoute, collabRoute, type ActivityTarget } from '@/data/activity-route';
import { openElsewhere } from '@/data/browser';
import { markServerActivityRead } from '@/data/activity-store';
import { getInboxThread, type InboxThreadDTO } from '@/data/api/inbox';
import { sendToInbox } from '@/data/inbox-outbox';
import { ringFromPush } from '@/data/incoming-call';
import { inboxNotice } from '@/data/inbox-rows';
import { inboxThread, putInboxThread, quietInboxPush, refreshInbox, tellsOfInbox } from '@/data/inbox-store';
import { MESSAGE_TASK } from '@/data/background-tasks';
import { handleSecurityNoticeEvent } from '@/data/security-notice';
import { syncVoipToken } from '@/data/voip-calls';

/**
 * Foreground presentation — show banner/sound when the app is open.
 * Must run once at module load (before any notification is received).
 */
Notifications.setNotificationHandler({
  handleNotification: async (n) => {
    // With the app open, a message shows the app's own banner (#656), never
    // the system's: a message notification that still reaches here (built
    // elsewhere just as the app came forward) stays in the list, quietly.
    // Games have a banner of their own too, and the system's would cover it.
    const type = (n.request.content.data as { type?: string } | undefined)?.type;
    // So do invitations into a live, and one already open needs no telling.
    // And a call rings on its own screen (see `listenForForegroundMessages`).
    const quiet = type === 'message.new' || type === 'call.incoming' || type?.startsWith('play.') || quietLivePush(n.request.content.data) || quietInboxPush(n.request.content.data);
    if (quiet && AppState.currentState === 'active') {
      return { shouldShowBanner: false, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: true };
    }
    return { shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: true };
  },
});

function platformForDevice(): NotifPlatform {
  if (Platform.OS === 'ios') return 'ios';
  if (Platform.OS === 'android') return 'android';
  if (Platform.OS === 'web') return 'web';
  return 'unknown';
}

/**
 * Ensure the Android default channel exists (required for Android 8+).
 */
async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('default', {
    name: 'Default',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: Palette.brand[600],
  });
}

/**
 * Request permission and return an Expo push token when available.
 * Falls back to null on web / simulators without push support.
 */
export async function getDevicePushToken(): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  // Physical device is required for real push on iOS; Android emulators can
  // still return Expo tokens in some setups — we try either way.
  if (!Device.isDevice && Platform.OS === 'ios') {
    return null;
  }

  await ensureAndroidChannel();

  const current = await Notifications.getPermissionsAsync();
  let status = current.status;
  if (status !== 'granted') {
    const requested = await Notifications.requestPermissionsAsync();
    status = requested.status;
  }
  if (status !== 'granted') {
    return null;
  }

  try {
    // iOS returns an APNs token from getDevicePushTokenAsync. The server's
    // native sender currently accepts FCM tokens only, so route iOS through
    // Expo, which delivers to APNs using this EAS project's push credentials.
    if (Platform.OS === 'ios') {
      const projectId =
        Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
      if (!projectId) {
        throw new Error('EAS project ID is missing; cannot create an Expo push token');
      }
      const token = await Notifications.getExpoPushTokenAsync({ projectId });
      return typeof token.data === 'string' ? token.data : null;
    }

    // Android returns the device's own FCM registration token, not an Expo
    // token. This keeps Android delivery direct through our FCM sender.
    //
    // An Expo token is delivered by Expo's servers, which means every
    // notification this app sends passes through a third party. The native
    // token goes straight from our server to Google, and the server already
    // routes by token shape — it has both senders and picks by prefix.
    //
    // Requires google-services.json in the build; without it Android has no
    // project to register against and this throws rather than returning a
    // token that would be silently refused later.
    const token = await Notifications.getDevicePushTokenAsync();
    return typeof token.data === 'string' ? token.data : null;
  } catch (err) {
    // No Google Play services, or a build without the Firebase config.
    // Reported as "no token" rather than thrown: a device that cannot
    // receive push must still be able to use the app.
    console.warn('[push] could not obtain a push token:', err);
    return null;
  }
}

/**
 * Obtain a push token and register it with the Socialize API.
 * Safe to call multiple times (upsert on the server).
 */
export async function registerPushWithServer(): Promise<string | null> {
  const token = await getDevicePushToken();
  if (!token) {
    // An iPhone rings through CallKit without the permission for notifications,
    // so its PushKit token is still worth giving (#810).
    void syncVoipToken();
    return null;
  }
  await registerPushDevice(token, platformForDevice());
  // The server keeps the PushKit token on the same device row, so it can only
  // be given once that row exists.
  void syncVoipToken();
  return token;
}

/**
 * Drop this device's push token on sign-out.
 *
 * Without it the server keeps a token for a device where nobody is signed
 * in, and the next person to use that phone gets notifications for an
 * account that is not theirs.
 */
export async function unregisterPushWithServer(): Promise<void> {
  try {
    // The server identifies the device from the session, not from a token we
    // hand it: it deletes the row for this user_id + device_id pair.
    //
    // Bounded, because this runs before the session is torn down and a
    // request with no deadline would leave someone stuck on a screen they
    // asked to leave. Three seconds is long enough for a real network and
    // short enough not to be felt.
    await Promise.race([
      unregisterPushDevice(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3000)),
    ]);
  } catch {
    // Offline, revoked, slow — sign-out continues regardless. The cost of
    // failing here is a stale token, which the server drops on its first
    // `Unregistered` response from FCM anyway.
  }
}

/** Category the server tags message pushes with, so the reply box appears. */
export const MESSAGE_CATEGORY = 'yo.message';

/**
 * Declare the reply action on message notifications.
 *
 * A category is what turns a notification into something you can act on
 * without opening the app. Registered once at startup — the OS keeps it, and
 * the server only has to name it in the payload.
 */
export async function registerNotificationActions(): Promise<void> {
  try {
    await Notifications.setNotificationCategoryAsync(MESSAGE_CATEGORY, [
      {
        identifier: 'reply',
        buttonTitle: t('push.reply'),
        textInput: {
          submitButtonTitle: t('push.send'),
          placeholder: t('push.reply_placeholder'),
        },
        options: { opensAppToForeground: false },
      },
      {
        identifier: 'mark_read',
        buttonTitle: t('push.mark_read'),
        options: { opensAppToForeground: false },
      },
    ]);
  } catch (err) {
    // Older Android versions and some launchers ignore categories. The
    // notification still arrives; it just cannot be replied to inline.
    console.warn('[push] notification actions unavailable:', err);
  }
}

/**
 * Handle a reply typed straight into the notification.
 *
 * Returns an unsubscribe function. The reply goes through the same encrypted
 * send path as the composer — see data/quick-reply. Replying from the lock
 * screen must not be a way around the encryption.
 */
export function listenForNotificationReplies(): () => void {
  const handle = (response: Notifications.NotificationResponse) => {
    const data = response.notification.request.content.data as
      | { chat_id?: string; message_id?: string; type?: string; mode?: string }
      | undefined;
    // Whatever is not a message is an entry in the activity tab too: opened
    // from here, it is read there.
    const entryId = Number((data as { activity_id?: string } | undefined)?.activity_id);
    if (data?.type !== 'activity' && Number.isFinite(entryId) && entryId > 0) {
      void bootstrapAuth().then((ok) => {
        if (ok) markServerActivityRead(entryId);
      });
    }

    // An activity entry (#547): a reply, a mention, a channel's news. Open
    // where it happened, and it is read.
    if (data?.type === 'activity') {
      const target = data as unknown as ActivityTarget & { activity_id?: string };
      void (async () => {
        if (!(await bootstrapAuth())) return;
        const id = Number(target.activity_id);
        if (Number.isFinite(id) && id > 0) markServerActivityRead(id);
        const link = activityLink(target);
        if (link) {
          // Behind what opens, the entry that brought it.
          router.push('/activity' as never);
          await openElsewhere(link);
          return;
        }
        const route = activityRoute(target);
        router.push((route ?? '/activity') as never);
      })();
      return;
    }

    // The account: a sign-in, a credential that changed. The sessions screen is
    // where one that was not mine is ended.
    if (data?.type === 'new_login' || data?.type === 'credential_changed') {
      void (async () => {
        if (await bootstrapAuth()) router.push('/sessions' as never);
      })();
      return;
    }

    // Collaborative stories (#654). The invite and the reminder are pushes of
    // their own; everything else comes as an activity entry, above.
    const collabId = (data as { collab_id?: string } | undefined)?.collab_id;
    if ((data?.type === 'story.collab_invite' || data?.type === 'story.collab_expiring') && collabId) {
      const collabTitle = (data as { collab_title?: string }).collab_title ?? '';
      void (async () => {
        if (!(await bootstrapAuth())) return;
        if (data.type === 'story.collab_expiring') {
          // Ending soon and nothing added yet: straight to the camera.
          router.push({ pathname: '/camera', params: { collabId, collabTitle } });
        } else {
          router.push((collabRoute(collabId) ?? '/story-collabs') as never);
        }
      })();
      return;
    }

    // A live: it started, or I was invited to watch it or to host it. One that
    // is over by now says so on its own screen.
    const liveId = (data as { live_id?: string } | undefined)?.live_id;
    if (data?.type?.startsWith('live.') && liveId) {
      void (async () => {
        if (!(await bootstrapAuth())) return;
        dismissLiveInvite();
        router.push(`/live/${liveId}`);
      })();
      return;
    }

    // What people make for Zwo (#754): a version that was looked at, a comment, an invitation to test.
    const made = creationPushRoute(data?.type, (data as { creation_id?: string } | undefined)?.creation_id);
    if (made) {
      void (async () => {
        if (await bootstrapAuth()) router.push(made as never);
      })();
      return;
    }

    // A game table (#260): an invitation, someone at the door, a seat given,
    // or a person looking for an opponent at a game you follow.
    if (data?.type?.startsWith('play.')) {
      const { table_id: playTable, game } = data as { table_id?: string; game?: string };
      void (async () => {
        if (!(await bootstrapAuth())) return;
        if (playTable) router.push(`/play/${playTable}`);
        else if (data.type === 'play.wanted_anyone' && game) router.push({ pathname: '/play/match', params: { game } });
        else router.push('/play');
      })();
      return;
    }

    // Someone mentioned you on a story (#431): open it. The server only sends
    // this to people the story is shown to.
    const storyId = (data as { story_id?: string } | undefined)?.story_id;
    if ((data?.type === 'story.mention' || data?.type === 'story.reshared') && storyId) {
      void (async () => {
        if (!(await bootstrapAuth())) return;
        router.push(`/story/${storyId}`);
      })();
      return;
    }

    // An anonymous conversation (#514): the push names nobody, the tap opens
    // it. An invitation opens the screen where the person picks name or alias.
    const anonId = (data as { conversation_id?: string } | undefined)?.conversation_id;
    if (data?.type?.startsWith('anon.') && anonId) {
      void (async () => {
        if (!(await bootstrapAuth())) return;
        if (data.type === 'anon.invite') router.push({ pathname: '/anon/join', params: { id: anonId } });
        else router.push(`/anon/${anonId}`);
      })();
      return;
    }

    // A message on Instagram or Facebook (#337). Several at once have no
    // conversation of their own to open.
    if (data?.type === 'inbox.message') {
      const { thread_id: thread, app } = data as { thread_id?: string; app?: string };
      void (async () => {
        if (!(await bootstrapAuth())) return;
        if (thread && response.actionIdentifier === 'reply') {
          // Who it is, for what to say if it does not go.
          if (!inboxThread(thread)) await refreshInbox();
          sendToInbox(thread, { text: (response as { userText?: string }).userText ?? '' });
          return;
        }
        if (thread && response.actionIdentifier === 'mark_read') {
          // Reading it is what marks it.
          await getInboxThread(thread).then((page) => putInboxThread(page.thread), () => {});
          return;
        }
        if (thread) router.push({ pathname: '/inbox/[id]', params: { id: thread } });
        else router.push({ pathname: '/inbox', params: { app: app ?? '' } });
      })();
      return;
    }

    const chatId = data?.chat_id;
    if (!chatId) return;

    // A group event is near, or starting (#336): its card, in its group.
    if (data?.type?.startsWith('event.')) {
      const message = (data as { event_id?: string }).event_id;
      void (async () => {
        if (!(await bootstrapAuth())) return;
        if (getOpenChat() === chatId) router.setParams({ message });
        else router.push({ pathname: '/chat/[id]', params: { id: chatId, ...(message ? { message } : {}) } });
      })();
      return;
    }

    void (async () => {
      if (!(await bootstrapAuth())) return;

      // Tapping an incoming-call notification answers it. `incoming` is what
      // stops the answering phone asking the server to ring everyone again.
      // A call is not the history: the phone already rang with the caller's
      // name, so a locked chat must not leave the tap doing nothing.
      if (data?.type === 'call.incoming') {
        const mode = (data as { mode?: string }).mode === 'video' ? 'video' : 'voice';
        router.push(`/call/${chatId}?mode=${mode}&incoming=1`);
        return;
      }

      // A tap opens the conversation. A locked one asks for its code there, so
      // the lock below is only for what acts without opening it.
      if (response.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) {
        if (getOpenChat() !== chatId) router.push(`/chat/${chatId}`);
        return;
      }

      if (!(await bootstrapChatPrefs())) return;
      if (getChatPrefs(chatId).locked && !isRevealed(chatId)) return;

      if (response.actionIdentifier === 'reply') {
        const text = (response as { userText?: string }).userText ?? '';
        if (!text.trim()) return;
        void sendQuickReply(chatId, text).catch((err) => {
          // Reaching here now means the reply was never even queued — no
          // session, or the local database would not open. A send that merely
          // fails is the outbox's problem, and it keeps the message.
          console.warn('[push] quick reply not queued:', err);
        });
        return;
      }

      if (response.actionIdentifier === 'mark_read') {
        // The id the notification was raised for. Without it there is nothing
        // to mark: the read receipt names a message, not a chat.
        const messageId = Number(data?.message_id);
        if (Number.isFinite(messageId) && messageId > 0) {
          void markRead(chatId, messageId)
            .then(() => markChatRead(chatId, messageId))
            .catch(() => {});
        }
      }
    })();
  };

  const seen = new Set<string>();
  const receive = (response: Notifications.NotificationResponse) => {
    const key = `${response.notification.request.identifier}|${response.actionIdentifier}`;
    if (seen.has(key)) return;
    seen.add(key);
    // Not before the app is at the chat list: landing there closes any screen
    // opened earlier, and the tap ended on the list.
    whenAppEntered(() => handle(response));
  };
  const sub = Notifications.addNotificationResponseReceivedListener(receive);
  // The tap that opened a closed app comes before anything listens and is not
  // sent again: it has to be asked for. Cleared, or a reload would repeat it.
  try {
    const first = Notifications.getLastNotificationResponse();
    if (first) {
      Notifications.clearLastNotificationResponse();
      receive(first);
    }
  } catch {
    // web has no such thing
  }
  return () => sub.remove();
}


/**
 * A notification you get for signing up.
 *
 * Its real job is diagnostic. Push has three independent halves — a token
 * registered on the server, a credential the server can send with, and a
 * build that carries google-services.json — and when it is silent there is no
 * way to tell which half is missing. This fires on the one occasion the app
 * knows all three were just exercised, so a phone that stays quiet says
 * something specific.
 *
 * Local, not a round trip through FCM: the point is to confirm this device
 * can display a notification at all, before blaming the server.
 */
export async function notifyWelcome(displayName?: string): Promise<void> {
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: t('push.welcome_title'),
        body: displayName
          ? t('push.welcome_body_named', { name: displayName })
          : t('push.welcome_body'),
        data: { type: 'welcome' },
      },
      // Two seconds, not immediate: the account screen is still settling and
      // a notification fired mid-transition is easy to miss.
      trigger: { seconds: 2, type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL },
    });
  } catch (err) {
    console.warn('[push] welcome notification failed:', err);
  }
}

/**
 * Register the background message task with the OS.
 *
 * The task itself is defined in `data/background-tasks`, which the app's entry
 * imports: it has to exist in the global scope of the bundle, not be created
 * here in an effect. This only tells expo-notifications to run it.
 */
export function registerBackgroundMessageHandler(): void {
  try {
    void Notifications.registerTaskAsync(MESSAGE_TASK);
  } catch (err) {
    // Older Android versions and some launchers refuse the task. The app still
    // works; messages just arrive silently until it is opened.
    console.warn('[push] background handler unavailable:', err);
  }
}

/**
 * Handle message pushes that arrive while the app is open.
 *
 * The server pushes to connected clients now: being connected means the app is
 * running, not that this conversation is on screen. The builder stays quiet
 * about the chat currently being read.
 */
export function listenForForegroundMessages(): () => void {
  const sub = Notifications.addNotificationReceivedListener((n) => {
    const payload = n.request.content.data as MessagePushData | undefined;
    if (payload?.type === 'message.new') {
      // Only what the server sent: a notification this app scheduled itself
      // has no trigger and was already handled.
      if (n.request.trigger == null) return;
      void presentInApp(payload);
    }
    // Instagram and Facebook (#337). The live connection tells of it too, and
    // whichever comes first is the one that shows.
    else if ((payload?.type as string | undefined) === 'inbox.message') {
      // One this app wrote itself was already told of.
      if (n.request.trigger == null) return;
      const id = (payload as unknown as { thread_id?: string }).thread_id;
      void refreshInbox().then(() => {
        const thread = id ? inboxThread(id) : undefined;
        if (thread && AppState.currentState === 'active') presentInboxInApp(thread);
      });
    }
    // A call that CallKit did not ring for: the app is open, so it rings here (#810).
    else if ((payload?.type as string | undefined) === 'call.incoming') {
      if (AppState.currentState === 'active') ringFromPush(payload);
    }
    // A new sign-in elsewhere (#585 §2) arrives as security push data.
    else if (payload && handleSecurityNoticeEvent(payload.type, payload)) return;
  });
  return () => sub.remove();
}

/**
 * A message while the app is open (#656): the conversation in the mini chat
 * reloads it, any other shows the app's banner under the same rules as the
 * system notification. In the background (a race on the way out), the system
 * notification as before.
 */
async function presentInApp(payload: MessagePushData): Promise<void> {
  if (AppState.currentState !== 'active') {
    // Already shown as a banner from the live connection: no system
    // notification on top as the app goes to the background.
    if (bannerShown(payload)) return;
    await presentMessageNotification(payload);
    return;
  }
  await presentMessageInApp(payload);
}

/**
 * Messages already announced in the app this session.
 *
 * A message now reaches an open app twice: over the live connection, which
 * does not depend on Apple or Google, and as a push. Whichever comes first
 * shows the banner; the other is a no-op.
 */
const announced = new Set<string>();

function bannerKey(p: MessagePushData): string | null {
  return p.chat_id && p.message_id ? `${p.chat_id}:${p.message_id}` : null;
}

function bannerShown(p: MessagePushData): boolean {
  const key = bannerKey(p);
  return !!key && announced.has(key);
}

/** The app's banner (or the mini chat) for a message, at most once each. */
export async function presentMessageInApp(payload: MessagePushData): Promise<void> {
  const key = bannerKey(payload);
  if (key) {
    if (announced.has(key)) return;
    announced.add(key);
    if (announced.size > 500) announced.delete(announced.values().next().value as string);
  }
  if (payload.chat_id && noteMiniChatMessage(payload.chat_id)) return;
  const notice = await buildMessageNotice(payload);
  if (notice) showMessageBanner(notice);
}

/** The same for a conversation on Instagram or Facebook (#337), once for each time it was written in. */
export function presentInboxInApp(thread: InboxThreadDTO): void {
  const key = `inbox:${thread.id}:${thread.last_at}`;
  if (announced.has(key) || !tellsOfInbox(thread)) return;
  announced.add(key);
  showMessageBanner(inboxNotice(thread));
}
