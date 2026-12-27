import * as Notifications from 'expo-notifications';
import { AppState } from 'react-native';

import { bootstrapAuth } from '@/data/auth-store';
import { inboxOnScreen } from '@/data/inbox-store';
import { inboxAppName } from '@/data/inbox-window';
import { openWords } from '@/data/inbox-words';
import { t } from '@/i18n';

/**
 * A message on Instagram or Facebook (#337) as a notification built here: the
 * words came closed with this phone's key, and nobody on the way could read
 * them. An iPhone shows the server's own line, which only says that there is one.
 */
export type InboxPush = { type?: string; thread_id?: string; app?: string; name?: string; sealed?: string };

/** What it says, or null when it is not for a phone to write. */
export async function inboxWordsFor(data: InboxPush): Promise<{ title: string; body: string } | null> {
  if (data.type !== 'inbox.message' || !data.thread_id || !data.sealed) return null;
  const words = await openWords(data.sealed).catch(() => null);
  return {
    title: `${data.name || t('inbox.someone')} · ${inboxAppName(data.app ?? '')}`,
    // One that this phone cannot open is still a message.
    body: words || t('push.new_message'),
  };
}

/** False when nothing was shown. With the app open, its own banner tells of it. */
export async function presentInboxNotification(data: InboxPush): Promise<boolean> {
  if (AppState.currentState === 'active' || inboxOnScreen() === data.thread_id) return false;
  if (!(await bootstrapAuth())) return false;
  const says = await inboxWordsFor(data);
  if (!says) return false;
  await notifyOfInbox(data.thread_id!, data.app ?? '', says.title, says.body);
  return true;
}

export async function notifyOfInbox(thread: string, app: string, title: string, body: string): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body: body.length > 140 ? `${body.slice(0, 137)}…` : body,
      data: { type: 'inbox.message', thread_id: thread, app },
      categoryIdentifier: 'yo.message',
    },
    trigger: null,
  });
}
