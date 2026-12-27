import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { BowlingMatch } from '@/components/game/bowling/bowling-match';
import { BowlingPractice } from '@/components/game/bowling/bowling-practice';
import { BowlingStage } from '@/components/game/bowling/bowling-stage';
import { GameLoading } from '@/components/play/game-loading';
import { bootstrapBowling } from '@/data/bowling/store';
import { useGameBridge } from '@/data/game-bridge';
import { useOpening } from '@/hooks/use-opening';
import { t } from '@/i18n';

/**
 * Ten-pin bowling.
 *
 *   /games/bowling?chat=<id>    a match between people of that chat
 *   /games/bowling              practice, alone
 *
 * A match is played over the chat's own messages, through the bridge the open
 * chat registers. With no chat underneath (a restored route, say) this goes to
 * the chat, which opens the lane again on top of itself.
 */
export default function BowlingScreen() {
  const { chat } = useLocalSearchParams<{ chat?: string }>();
  const bridge = useGameBridge(chat ?? '');
  const [practice, setPractice] = useState(false);
  const stranded = !!chat && !bridge && !practice;
  // The lane is heavy to draw for the first time: the page comes in first, and says that it is on its way.
  const { begun, drawn } = useOpening(!stranded);

  useEffect(() => {
    void bootstrapBowling();
  }, []);
  useEffect(() => {
    if (stranded) router.replace(`/chat/${chat}?game=bowling`);
  }, [stranded, chat]);

  return (
    <>
      {!begun || stranded ? <BowlingStage lane={null} /> : bridge && !practice ? <BowlingMatch bridge={bridge} onPractice={() => setPractice(true)} /> : <BowlingPractice chat={chat} />}
      {drawn ? null : <GameLoading name={t('bowling.row')} />}
    </>
  );
}
