import { acceptInvite, acceptTesting, leaveTesting } from '@/data/api/testing';
import { allowTests } from '@/data/creations/dev-mode';
import { uninstall } from '@/data/creations/install';
import { installed } from '@/data/creations/installed';
import { dropRuns } from '@/data/creations/runs';

/** Says yes to testing something, by the link it came in or by its id. With it goes that things under test may run on this phone. */
export async function joinTest(id: string, code?: string): Promise<void> {
  await (code ? acceptInvite(code) : acceptTesting(id));
  allowTests(true);
}

/** Leaves it: its version goes from the phone, and whoever made it sees no more of this person. An invitation is refused the same way. */
export async function leaveTest(id: string): Promise<void> {
  await leaveTesting(id);
  dropRuns(id);
  const it = installed(id);
  if (it?.channel === 'beta' && !it.over) await uninstall(id);
}
