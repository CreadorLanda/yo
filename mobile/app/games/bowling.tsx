import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { BowlingMatch } from '@/components/game/bowling/bowling-match';
import { BowlingPractice } from '@/components/game/bowling/bowling-practice';
import { BowlingStage, StageHint } from '@/components/game/bowling/bowling-stage';
import { bootstrapBowling } from '@/data/bowling/store';
import { useGameBridge } from '@/data/game-bridge';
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

  useEffect(() => {
    void bootstrapBowling();
  }, []);
  useEffect(() => {
    if (stranded) router.replace(`/chat/${chat}?game=bowling`);
  }, [stranded, chat]);

  if (!chat || practice) return <BowlingPractice chat={chat} />;
  if (!bridge) return <BowlingStage lane={null} footer={<StageHint>{t('bowling.opening')}</StageHint>} />;
  return <BowlingMatch bridge={bridge} onPractice={() => setPractice(true)} />;
}
