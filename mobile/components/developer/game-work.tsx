import { useMemo } from 'react';

import { goBack, PlainScreen } from '@/components/gallery/plain-screen';
import { ThreadNote } from '@/components/gallery/thread-note';
import { TableButton } from '@/components/play/bits';
import { WebGameStage } from '@/components/web-games/stage';
import { setGrant } from '@/data/creations/grants';
import { useInstalled } from '@/data/creations/installed';
import { hearProbe, tellPainted, useOpenTools } from '@/data/creations/tools';
import type { OpenWork } from '@/data/creations/work';
import { gameOf } from '@/data/web-games/creators';
import { t } from '@/i18n';

const NOWHERE: readonly string[] = [];
const NOTHING = () => {};

/** A game from the computer, or one that the team looks at, on the very stage that it will have. */
export function GameWork({ open, again }: { open: OpenWork; again: () => void }) {
  // What it may do can be changed while it is open, and with it the address it is opened at.
  const it = useInstalled(open.it.id) ?? open.it;
  const tools = useOpenTools();
  const game = useMemo(() => gameOf(it), [it]);
  if (!game) {
    return (
      <PlainScreen title={it.name}>
        <ThreadNote how="broken" title={t('developer.no_way')} body={t('developer.no_way_body')}>
          <TableButton tone="main" label={t('developer.no_way_allow')} onPress={() => setGrant(it.id, 'network', true)} />
        </ThreadNote>
      </PlainScreen>
    );
  }
  return (
    <WebGameStage
      game={game}
      at={NOWHERE}
      mark={it.channel === 'dev' ? 'work' : 'test'}
      fresh={tools?.fresh}
      onProbe={(m) => hearProbe(it.id, m)}
      onPainted={(ms) => tellPainted(it.id, ms)}
      // The table of a version from the computer is of its creator alone, and keeps this very one.
      onVersion={it.channel === 'dev' ? NOTHING : undefined}
      onRenew={async () => again()}
      onClosed={goBack}
    />
  );
}
