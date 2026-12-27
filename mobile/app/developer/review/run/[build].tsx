import { useLocalSearchParams } from 'expo-router';

import { GameWork } from '@/components/developer/game-work';
import { FilterWork, ModWork, ThemeWork } from '@/components/developer/work-pages';
import { AskedNote, PlainScreen } from '@/components/gallery/plain-screen';
import { ThreadNote } from '@/components/gallery/thread-note';
import { TableButton } from '@/components/play/bits';
import { StaffGate } from '@/components/review/staff-gate';
import { useReview, useReviewRun } from '@/hooks/use-review';
import { t } from '@/i18n';

/** A version that waits, running as it would for whoever installs it, with the tools of whoever makes it over it. */
export default function ReviewRunScreen() {
  return <StaffGate>{() => <Runs />}</StaffGate>;
}

function Runs() {
  const { build } = useLocalSearchParams<{ build: string }>();
  const review = useReview(build);
  const { open, wrong, again } = useReviewRun(review.value);
  if (open) {
    const props = { open, work: { findings: [] } };
    switch (open.kind) {
      case 'game':
        return <GameWork open={open} again={again} />;
      case 'theme':
        return <ThemeWork {...props} />;
      case 'filter':
        return <FilterWork {...props} />;
      default:
        return <ModWork {...props} />;
    }
  }
  return (
    <PlainScreen title={review.value?.item.name}>
      {wrong ? (
        <ThreadNote how="broken" title={t('developer.work_wrong')} body={[t(`creations.cannot_${wrong.why}`, { name: review.value?.item.name ?? '' }), wrong.reason].filter(Boolean).join('\n\n')}>
          <TableButton label={t('gallery.again')} onPress={again} />
        </ThreadNote>
      ) : <AskedNote state={review.value ? 'loading' : review.state} again={() => void review.again()} title={t('review.gone')} />}
    </PlainScreen>
  );
}
