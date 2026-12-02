import type { appAlert as appAlertFn } from './dialog-store';

export type Translate = (key: string) => string;

/**
 * Confirm before deleting a chat (#391). One stray tap on the long-press
 * sheet must not hide a chat and clear its history. Shows a cancel /
 * destructive dialog; `removeChat` only runs from the destructive button.
 */
export function confirmChatDelete(
  chatId: string,
  t: Translate,
  appAlert: typeof appAlertFn,
  removeChat: (chatId: string) => Promise<void>,
  onError: () => void,
): void {
  appAlert(t('chats.delete_confirm_title'), t('chats.delete_confirm_body'), [
    { text: t('common.cancel'), style: 'cancel' },
    {
      text: t('chats.delete'),
      style: 'destructive',
      onPress: () => {
        void removeChat(chatId).catch(onError);
      },
    },
  ]);
}
