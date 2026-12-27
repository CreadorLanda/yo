import { useEffect } from 'react';

import { AskCard, type AskInk } from '@/components/whatsapp/ask-card';
import { useCurrentUser } from '@/data/auth-store';
import { displayChatName } from '@/data/chat-identity';
import { useChats } from '@/data/chat-store';
import { isGroupAdmin, useGroup } from '@/data/group-store';
import { settleAsks } from '@/data/imports-store';
import type { MessageAttachment } from '@/data/mock';
import { askState, type AskLine } from '@/data/whatsapp/ask';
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
  const chat = chats.find((c) => c.id === chatId);
  // What the chat is, and not what the request says of itself, decides who answers.
  const inGroup = chat ? chat.type === 'group' : ask.group;
  const group = useGroup(inGroup ? chatId : undefined);
  const other = (chat && !inGroup && displayChatName(chat, '', '')) || senderName || t('wa_import.ask_other');
  const asker = inGroup ? senderName || t('wa_import.ask_other') : other;

  const admin = inGroup && isGroupAdmin(group);
  // Made an admin while my request waited: it has its answer.
  const mineToSettle = mine && admin && askState(answers) === 'waiting';
  useEffect(() => {
    if (mineToSettle) void settleAsks().catch(() => {});
  }, [mineToSettle]);

  const nameOf = (from: AskLine['from']) => {
    if (from === 'me') return mine ? t('wa_import.ask_you') : asker;
    if (from === 'you') return mine ? other : t('wa_import.ask_you');
    if (from && from === me) return t('wa_import.ask_you');
    return group?.members?.find((m) => m.id === from)?.name ?? t('wa_import.ask_other');
  };

  return (
    <AskCard
      ask={ask}
      group={inGroup}
      answers={answers}
      mine={mine}
      asker={asker}
      nameOf={nameOf}
      ink={ink}
      onAnswer={inGroup && !admin ? undefined : onAnswer}
      onLongPress={onLongPress}
    />
  );
}
