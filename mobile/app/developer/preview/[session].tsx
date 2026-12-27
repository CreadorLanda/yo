import { useLocalSearchParams } from 'expo-router';

import { DevGate } from '@/components/developer/dev-gate';
import { Findings } from '@/components/developer/findings';
import { FilterWork, ModWork, ThemeWork } from '@/components/developer/work-pages';
import { GameWork } from '@/components/developer/game-work';
import { AskedNote, PlainScreen } from '@/components/gallery/plain-screen';
import { ThreadNote } from '@/components/gallery/thread-note';
import { TableButton } from '@/components/play/bits';
import { useWork } from '@/hooks/use-work';
import { t } from '@/i18n';

/**
 * What is on the computer, on this phone (#754): held to the same as anything
 * from the gallery, and changing at each save for as long as this page is open.
 * The tools are over it, and over the rest of the app
 * (components/developer/work-host.tsx).
 */
export default function PreviewScreen() {
  return <DevGate><Preview /></DevGate>;
}

function Preview() {
  const { session } = useLocalSearchParams<{ session: string }>();
  const now = useWork(session);
  const { open, work, wrong, state, again } = now;
  if (open && state !== 'missing') {
    const props = { open, work: work! };
    switch (open.kind) {
      case 'game':
        return <GameWork {...props} again={again} />;
      case 'theme':
        return <ThemeWork {...props} />;
      case 'filter':
        return <FilterWork {...props} />;
      default:
        return <ModWork {...props} />;
    }
  }
  return (
    <PlainScreen title={work?.name || t('developer.preview')}>
      {state === 'waiting' ? (
        <ThreadNote how="waiting" title={t('developer.work_waits')} body={t('developer.work_waits_body')} />
      ) : wrong ? (
        <>
          <ThreadNote how="broken" title={t('developer.work_wrong')} body={[t(`creations.cannot_${wrong.why}`, { name: work?.name ?? '' }), wrong.reason].filter(Boolean).join('\n\n')}>
            <TableButton label={t('gallery.again')} onPress={again} />
          </ThreadNote>
          {work?.findings.length ? <Findings all={work.findings} /> : null}
        </>
      ) : (
        <AskedNote state={state === 'open' ? 'loading' : state} again={again} title={t('developer.work_gone')} body={t('developer.work_gone_body')} />
      )}
    </PlainScreen>
  );
}
