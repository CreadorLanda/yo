import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';

import { CARD_MOST } from '@/components/play/chat-game-card';
import { ClothCard } from '@/components/play/cloth-card';
import { useCurrentUser } from '@/data/auth-store';
import { MIN_PLAYERS, replayMatch } from '@/data/bowling/match';
import { useGameBridge } from '@/data/game-bridge';
import { t } from '@/i18n';

/**
 * A bowling match in the chat it is played in, on the same card as our other
 * games: who is in it, how it goes, and the way to the lane. A match that
 * another has replaced leads to that one.
 */
export function BowlingCard({ chatId, gameId, onPress, onLongPress }: {
  chatId?: string;
  /** The match this message began. */
  gameId?: string;
  onPress?: () => void;
  onLongPress?: () => void;
}) {
  const me = useCurrentUser()?.id;
  const { width, fontScale } = useWindowDimensions();
  const bridge = useGameBridge(chatId ?? '');
  const events = bridge?.bowling;
  const match = useMemo(() => (events ? replayMatch(events) : null), [events]);
  const now = match && gameId && match.gameId === gameId ? match : null;
  const people = (now?.playerIds ?? []).map((id) => {
    const p = bridge?.players.find((one) => one.id === id);
    return { user_id: id, username: p?.username ?? '', avatar: p?.avatarUri ?? '' };
  });
  const mine = !!now && !!me && now.playerIds.includes(me) && !now.out.includes(me);

  const line =
    now?.phase === 'lobby'
      ? t('bowling.lobby_count', { n: people.length, max: now.seats })
      : now?.phase === 'playing'
        ? t(now.currentId === me ? 'bowling.your_turn' : 'play.playing_now')
        : now?.phase === 'ended'
          ? t('bowling.over')
          : t('bowling.invite');
  const label =
    now?.phase === 'lobby' && !mine
      ? t('play.join')
      : now?.phase === 'playing'
        ? t(mine ? 'bowling.resume' : 'bowling.watch')
        : t('play.play_now');
  return (
    <ClothCard
      game="bowling"
      people={people}
      seats={now ? Math.max(now.seats, people.length) : MIN_PLAYERS}
      line={line.charAt(0).toUpperCase() + line.slice(1)}
      label={label}
      width={Math.min(CARD_MOST * Math.max(1, fontScale), width * (fontScale > 1.3 ? 0.72 : 0.62))}
      disabled={!onPress}
      name={`${t('bowling.title')}. ${line}. ${label}`}
      onPress={() => onPress?.()}
      onLongPress={onLongPress}
    />
  );
}
