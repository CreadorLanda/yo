import { useMemo, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';

import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Typography } from '@/constants/theme';
import { laneOil } from '@/data/bowling/match';
import type { ThrowResult } from '@/data/bowling/physics';
import { viewGame } from '@/data/bowling/score';
import { saveBowling, useBowlingPrefs } from '@/data/bowling/store';
import { newSeed } from '@/data/game';
import { sendTextToChat } from '@/data/send-contact';
import { t } from '@/i18n';

import { BowlingLane } from './bowling-lane';
import { BowlingStage, StageButton, StageHint, StageHow, StageTitle } from './bowling-stage';
import { callOut, worthReplay, type Callout } from './callout';
import type { Verdict } from './lane-props';
import { ScoreSheet } from './score-sheet';

const fullRack = () => Array<boolean>(10).fill(true);

interface Outcome {
  rolls: number[];
  left: boolean[];
  pins: number;
  gutter: boolean;
}

/** Ten frames alone. The score can be sent to the chat it was opened from. */
export function BowlingPractice({ chat }: { chat?: string }) {
  const c = useTable();
  const { best, cloth } = useBowlingPrefs();
  const [seed, setSeed] = useState(newSeed);
  const [rolls, setRolls] = useState<number[]>([]);
  const [standing, setStanding] = useState(fullRack);
  const [callout, setCallout] = useState<Callout | null>(null);
  const [record, setRecord] = useState(false);
  const [share, setShare] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');
  const outcome = useRef<Outcome | null>(null);
  const game = useMemo(() => viewGame(rolls), [rolls]);

  const onThrown = ({ knocked, gutter }: ThrowResult): Verdict => {
    const pins = knocked.filter(Boolean).length;
    const left = standing.map((up, i) => up && !knocked[i]);
    const cleared = !left.some(Boolean);
    outcome.current = { rolls: [...rolls, pins], left, pins, gutter };
    return { standing: left, party: cleared, replay: worthReplay(pins, cleared, game.rerack) };
  };

  const onShown = () => {
    const o = outcome.current;
    if (o) setCallout(callOut(o.pins, !o.left.some(Boolean), game.rerack, o.gutter));
  };

  const onDone = () => {
    const o = outcome.current;
    if (!o) return;
    outcome.current = null;
    const after = viewGame(o.rolls);
    setCallout(null);
    setRolls(o.rolls);
    setStanding(after.rerack || after.done ? fullRack() : o.left);
    if (after.done && after.score > best) {
      setRecord(true);
      saveBowling({ best: after.score });
    }
  };

  const again = () => {
    setSeed(newSeed());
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
      lane={
        <BowlingLane
          cloth={cloth}
          standing={standing}
          oil={laneOil(seed, game.current)}
          enabled={!game.done && !callout}
          onThrown={onThrown}
          onShown={onShown}
          onDone={onDone}
          onRack={() => setCallout(null)}
        />
      }
      aside={best > 0 ? <Text style={[styles.best, { color: c.soft }]}>{t('bowling.best', { n: best })}</Text> : null}
      callout={callout}
      card={
        game.done ? (
          <>
            {record ? <Text style={[styles.record, { color: c.win }]}>{t('bowling.new_best')}</Text> : null}
            <StageTitle>{t('bowling.final', { n: game.score })}</StageTitle>
            <ScoreSheet game={game} />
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
      footer={game.done ? null : rolls.length === 0 ? <StageHow /> : <ScoreSheet game={game} />}
    />
  );
}

const styles = StyleSheet.create({
  best: { ...Typography.label },
  record: { ...Typography.bodyStrong, textAlign: 'center' },
});
