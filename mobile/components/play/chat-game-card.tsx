import { useState } from 'react';
import { useWindowDimensions } from 'react-native';

import { GameCard } from '@/components/play/game-card';
import { playError } from '@/components/play/consent';
import type { GameId } from '@/data/api/play';
import { useCurrentUser } from '@/data/auth-store';
import { useChatTables } from '@/data/play-chat';
import { tableFor } from '@/data/play-list';
import { goToGame } from '@/data/play-meet';
import { rivalsOfChat } from '@/data/group-store';
import { doorKey, firstName, GAME_PLAYERS, gameNameKey, gameWord } from '@/data/play-model';
import { showToast } from '@/data/toast-store';
import { t } from '@/i18n';

/** As wide as a photo in the chat, and never more than this. */
export const CARD_MOST = 236;

type Props = {
  chatId?: string;
  game: GameId;
  /** Tells the chat, which knows who may write in it, that someone sat down. */
  tell?: (game: GameId, opened: boolean) => void;
  onLongPress?: () => void;
};

/**
 * A game sent in a chat. It is an open invitation rather than one table: a tap
 * leads to the table that is open now, or opens it and tells the chat, today
 * or next week.
 */
export function ChatGameCard({ chatId, game, tell, onLongPress }: Props) {
  const me = useCurrentUser()?.id;
  const { width, fontScale } = useWindowDimensions();
  const table = tableFor(game, useChatTables(chatId), me);
  const [busy, setBusy] = useState(false);
  const name = t(gameNameKey(game));
  const { max } = GAME_PLAYERS[game];
  const people = table?.people ?? [];
  const others = people.filter((p) => p.user_id !== me);
  const seated = t('play.at_table', { count: Math.min(people.length, max), max });
  const line = !table
    ? t(`play.about_${gameWord(game)}`)
    : table.status === 'playing'
      ? `${seated}, ${t('play.playing_now')}`
      : others.length === 1
        ? t('play.waiting_you', { name: firstName(others[0]) })
        : seated;
  const label = t(table ? doorKey(table) : 'play.play_now');

  const open = async () => {
    if (!chatId) return;
    setBusy(true);
    try {
      await goToGame({ chatId, game, seat: table?.id, tell, rivals: rivalsOfChat(chatId) });
    } catch (e) {
      showToast(playError(e), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <GameCard
      game={game}
      people={people}
      line={line}
      label={label}
      // Large type takes the room a long message would.
      width={Math.min(CARD_MOST * Math.max(1, fontScale), width * (fontScale > 1.3 ? 0.72 : 0.62))}
      busy={busy}
      disabled={!chatId}
      name={`${name}. ${line.replace(/\.$/, '')}. ${label}`}
      onPress={() => void open()}
      onLongPress={onLongPress}
    />
  );
}
