import type { ReactNode } from 'react';

import { askDevMode } from '@/components/creations/dev-switch';
import { PlainScreen } from '@/components/gallery/plain-screen';
import { ThreadNote } from '@/components/gallery/thread-note';
import { TableButton } from '@/components/play/bits';
import { useDevMode } from '@/data/creations/dev-mode';
import { t } from '@/i18n';

/** Every page of developer mode is behind the switch: with it off there is only this, and what it would let in. */
export function DevGate({ children }: { children: ReactNode }) {
  const { mode } = useDevMode();
  if (mode) return children;
  return (
    <PlainScreen title={t('developer.title')}>
      <ThreadNote how="empty" title={t('developer.gate_title')} body={t('developer.gate_body')}>
        <TableButton tone="main" label={t('developer.gate_on')} onPress={() => void askDevMode(true)} />
      </ThreadNote>
    </PlainScreen>
  );
}
