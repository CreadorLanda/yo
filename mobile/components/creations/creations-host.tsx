import { useEffect } from 'react';

import { AskingHost } from '@/components/creations/asking-host';
import { TrialHost } from '@/components/creations/trial-host';
import { WorkHost } from '@/components/developer/work-host';
import { useCurrentUser } from '@/data/auth-store';
import { startCreations } from '@/data/creations/life';

/** Everything of the gallery that belongs to no page, for as long as somebody is signed in. */
export function CreationsHost() {
  const me = useCurrentUser()?.id;
  useEffect(() => (me ? startCreations() : undefined), [me]);
  if (!me) return null;
  return (
    <>
      <TrialHost />
      <WorkHost />
      <AskingHost />
    </>
  );
}
