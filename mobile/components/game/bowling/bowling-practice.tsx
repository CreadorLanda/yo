import { useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';

import { Text } from '@/components/ui/text';
import { BowlingColors, Typography } from '@/constants/theme';
import type { ThrowResult } from '@/data/bowling/physics';
import { viewGame } from '@/data/bowling/score';
import { saveBowling, useBowlingPrefs } from '@/data/bowling/store';
import { sendTextToChat } from '@/data/send-contact';
import { t } from '@/i18n';

import { BowlingLane } from './bowling-lane';
import { BowlingStage, StageButton, StageHint, StageTitle } from './bowling-stage';
import { CALLOUT_MS, callOut } from './callout';
import { ScoreSheet } from './score-sheet';

const fullRack = () => Array<boolean>(10).fill(true);

/** Ten frames alone. The score can be sent to the chat it was opened from. */
export function BowlingPractice({ chat }: { chat?: string }) {
  const { best, cloth } = useBowlingPrefs();
  const [rolls, setRolls] = useState<number[]>([]);
  const [standing, setStanding] = useState(fullRack);
  const [callout, setCallout] = useState<string | null>(null);
  const [record, setRecord] = useState(false);
  const [share, setShare] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const game = viewGame(rolls);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const onResult = (result: ThrowResult) => {
    const pins = result.knocked.filter(Boolean).length;
    const next = [...rolls, pins];
    const after = viewGame(next);
    const cleared = standing.every((up, i) => !up || result.knocked[i]);
    setCallout(callOut(pins, cleared, game.rerack, result.gutter));
    timer.current = setTimeout(() => {
      setCallout(null);
      setRolls(next);
      setStanding(after.rerack || after.done ? fullRack() : standing.map((up, i) => up && !result.knocked[i]));
      if (after.done && after.score > best) {
        setRecord(true);
        saveBowling({ best: after.score });
      }
    }, CALLOUT_MS);
  };

  const again = () => {
    setRolls([]);
    setStanding(fullRack());
    setRecord(false);
    setShare('idle');
  };

  const sendScore = async () => {
    if (!chat) return;
    setShare('sending');
    try {
      await sendTextToChat(chat, t('bowling.share_text', { n: game.score, strikes: game.strikes }));
      setShare('sent');
    } catch {
      setShare('failed');
    }
  };

  return (
    <BowlingStage
      lane={<BowlingLane cloth={cloth} standing={standing} enabled={!game.done && !callout} onResult={onResult} />}
      aside={best > 0 ? <Text style={styles.best}>{t('bowling.best', { n: best })}</Text> : null}
      top={<ScoreSheet game={game} />}
      callout={callout}
      card={
        game.done ? (
          <>
            {record ? <Text style={styles.record}>{t('bowling.new_best')}</Text> : null}
            <StageTitle>{t('bowling.final', { n: game.score })}</StageTitle>
            <StageButton main label={t('bowling.again')} onPress={again} />
            {chat ? (
              <StageButton
                label={t(share === 'sent' ? 'bowling.shared' : 'bowling.share')}
                onPress={() => void sendScore()}
                disabled={share === 'sending' || share === 'sent'}
              />
            ) : null}
            {share === 'failed' ? <StageHint>{t('bowling.share_failed')}</StageHint> : null}
          </>
        ) : null
      }
      footer={rolls.length === 0 ? <StageHint>{t('bowling.hint')}</StageHint> : null}
    />
  );
}

const styles = StyleSheet.create({
  best: { ...Typography.label, color: BowlingColors.onStageMuted },
  record: { ...Typography.bodyStrong, color: BowlingColors.panelActive, textAlign: 'center' },
});
