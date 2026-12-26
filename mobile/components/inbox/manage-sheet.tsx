import { router } from 'expo-router';

import { ActionSheet } from '@/components/ui/action-sheet';
import type { InboxThreadDTO } from '@/data/api/inbox';
import { appRoute } from '@/data/connected-apps';
import { appAlert } from '@/data/dialog-store';
import { keepInbox, showInChats, useInbox } from '@/data/inbox-store';
import { inboxAppName } from '@/data/inbox-window';
import { showToast } from '@/data/toast-store';
import { useLast } from '@/hooks/use-last';
import { t } from '@/i18n';

/** What can be done with a conversation from Instagram or Facebook (#337): the same as with any other, and hiding all of its app's. */
export function ManageInboxSheet({
  thread: asked,
  onClose,
  onOpenThere,
}: {
  thread: InboxThreadDTO | null;
  onClose: () => void;
  onOpenThere?: () => void;
}) {
  const { inbox } = useInbox();
  const thread = useLast(asked);
  if (!thread) return null;
  const name = inboxAppName(thread.app);
  const shown = !!inbox?.apps.find((a) => a.app === thread.app)?.in_chats;

  const pick = async (key: 'pin' | 'mute' | 'archive' | 'hide' | 'there' | 'app') => {
    onClose();
    if (key === 'there') return onOpenThere?.();
    if (key === 'app') return router.push(appRoute(thread.app) as never);
    try {
      if (key === 'pin') await keepInbox(thread.id, { pinned: !thread.pinned_at });
      if (key === 'mute') await keepInbox(thread.id, { muted: !thread.muted });
      if (key === 'archive') await keepInbox(thread.id, { archived: !thread.archived });
      if (key === 'hide') {
        await showInChats(thread.app, !shown);
        showToast(t(shown ? 'inbox.hidden' : 'inbox.shown', { name }), 'success', 4200);
      }
    } catch {
      appAlert(t('chats.action_failed_title'), t('chats.action_failed_body'));
    }
  };

  return (
    <ActionSheet
      visible={asked != null}
      title={thread.name || t('inbox.someone')}
      onClose={onClose}
      onPick={(key) => void pick(key)}
      actions={[
        { key: 'pin', icon: thread.pinned_at ? 'pin' : 'pin-outline', label: t(thread.pinned_at ? 'chats.unpin' : 'chats.pin') },
        {
          key: 'mute',
          icon: thread.muted ? 'volume-high-outline' : 'volume-mute-outline',
          label: t(thread.muted ? 'chats.unmute' : 'chats.mute'),
        },
        { key: 'archive', icon: 'archive-outline', label: t(thread.archived ? 'chats.unarchive' : 'chats.archive') },
        ...(onOpenThere ? [{ key: 'there' as const, icon: 'open-outline' as const, label: t('inbox.open_there', { name }) }] : []),
        {
          key: 'hide',
          icon: shown ? 'eye-off-outline' : 'eye-outline',
          label: t(shown ? 'inbox.hide' : 'inbox.show', { name }),
          hint: t(shown ? 'inbox.hide_hint' : 'inbox.show_hint'),
        },
        { key: 'app', icon: 'settings-outline', label: t('inbox.settings', { name }) },
      ]}
    />
  );
}
