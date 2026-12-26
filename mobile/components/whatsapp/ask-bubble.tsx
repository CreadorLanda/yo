import { AskCard, type AskInk } from '@/components/whatsapp/ask-card';
import { useCurrentUser } from '@/data/auth-store';
import { displayChatName } from '@/data/chat-identity';
import { useChats } from '@/data/chat-store';
import { useGroup } from '@/data/group-store';
import type { MessageAttachment } from '@/data/mock';
import type { AskLine } from '@/data/whatsapp/ask';
import { t } from '@/i18n';

/** An import request in its chat, with the names the reader knows people by. */
export function AskBubble({
  attachment,
  chatId,
  mine,
  senderName,
  ink,
  onAnswer,
  onLongPress,
}: {
  attachment: Extract<MessageAttachment, { kind: 'import_request' }>;
  chatId?: string;
  mine: boolean;
  senderName?: string;
  ink: AskInk;
  onAnswer?: (ours: boolean) => void;
  onLongPress?: () => void;
}) {
  const me = useCurrentUser()?.id;
  const { chats } = useChats();
  const { ask, answers } = attachment;
  const group = useGroup(ask.group ? chatId : undefined);
  const chat = chats.find((c) => c.id === chatId);
  const other = (chat && !ask.group && displayChatName(chat, '', '')) || senderName || t('wa_import.ask_other');
  const asker = ask.group ? senderName || t('wa_import.ask_other') : other;

  const nameOf = (from: AskLine['from']) => {
    if (from === 'me') return mine ? t('wa_import.ask_you') : asker;
    if (from === 'you') return mine ? other : t('wa_import.ask_you');
    if (from && from === me) return t('wa_import.ask_you');
    return group?.members?.find((m) => m.id === from)?.name ?? t('wa_import.ask_other');
  };

  return (
    <AskCard ask={ask} answers={answers} mine={mine} asker={asker} nameOf={nameOf} ink={ink} onAnswer={onAnswer} onLongPress={onLongPress} />
  );
}
