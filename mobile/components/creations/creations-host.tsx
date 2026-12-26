import { useEffect } from 'react';

import { AskingHost } from '@/components/creations/asking-host';
import { TrialHost } from '@/components/creations/trial-host';
import { WorkHost } from '@/components/developer/work-host';
import { useCurrentUser } from '@/data/auth-store';
import { startCreations } from '@/data/creations/life';
import { opensWith } from '@/data/creations/openers';
import { FILTER_OPENER } from '@/data/lens/opener';

/** Everything of the gallery that belongs to no page, for as long as somebody is signed in. */
export function CreationsHost() {
  const me = useCurrentUser()?.id;
  useEffect(() => (me ? startCreations() : undefined), [me]);
  useEffect(() => opensWith('filter', FILTER_OPENER), []);
  if (!me) return null;
  return (
    <>
      <TrialHost />
      <WorkHost />
      <AskingHost />
    </>
  );
}
