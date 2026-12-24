import { router } from 'expo-router';
import { useState } from 'react';

import { playError } from '@/components/play/consent';
import { RankCard } from '@/components/play/rank-card';
import { useChats } from '@/data/chat-store';
import { readGameId } from '@/data/play-model';
import type { RankShare } from '@/data/play-ranking';
import { challenge } from '@/data/play-store';
import { showToast } from '@/data/toast-store';
import { t } from '@/i18n';

/**
 * A place in a ranking on a story. A friend of whoever shared it can take them
 * on from here; anyone else, and the author, goes to the ranking.
 */
export function StoryRankCard({ rank, color, authorId, isOwn, onLeave }: {
  rank: RankShare;
  color: string;
  authorId?: string;
  isOwn: boolean;
  /** The story is about to be covered. */
  onLeave: () => void;
}) {
  const { chats } = useChats();
  const [busy, setBusy] = useState(false);
  const game = readGameId(rank.game);
  const friend = !isOwn && !!authorId && chats.some((c) => c.type === 'direct' && c.peer_user_id === authorId && c.status !== 'pending');
  if (!game) return <RankCard rank={rank} color={color} />;

  const open = async () => {
    onLeave();
    if (!friend) {
      router.push({ pathname: '/play/ranking', params: { game } });
      return;
    }
    setBusy(true);
    try {
      router.push(`/play/${await challenge(game, authorId!)}`);
    } catch (e) {
      showToast(playError(e), 'error');
    } finally {
      setBusy(false);
    }
  };
  return <RankCard rank={rank} color={color} label={t(friend ? 'play.challenge' : 'play.rank_open')} busy={busy} onPress={() => void open()} />;
}
