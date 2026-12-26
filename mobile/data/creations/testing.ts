import { acceptInvite, acceptTesting, leaveTesting } from '@/data/api/testing';
import { allowTests } from '@/data/creations/dev-mode';
import { stopBringing } from '@/data/creations/flow';
import { uninstall } from '@/data/creations/install';
import { installedUnder, type Installed } from '@/data/creations/installed';
import { dropRuns } from '@/data/creations/runs';
import { holdAccount } from '@/data/creations/sitting';
import { showToast } from '@/data/toast-store';
import { t } from '@/i18n';

/** Says yes to testing something, by the link it came in or by its id. With it goes that things under test may run on this phone. */
export async function joinTest(id: string, code?: string): Promise<void> {
  const held = holdAccount();
  await (code ? acceptInvite(code) : acceptTesting(id));
  if (!held.aborted) allowTests(true);
}

/** Leaves it: its version goes from the phone, and whoever made it sees no more of this person. An invitation is refused the same way. */
export async function leaveTest(id: string): Promise<void> {
  const held = holdAccount();
  await leaveTesting(id);
  if (held.aborted) return;
  stopBringing(id);
  await dropTest(id);
}

/** Its test version goes from the phone, whoever ended it. */
export async function dropTest(id: string): Promise<void> {
  dropRuns(id);
  if (installedUnder(id)?.channel === 'beta') await uninstall(id);
}

/**
 * The server has no test of it for this person any more: it is over, its
 * creator took it back, or they were taken out of it. It goes, and they hear why
 * something is gone that they did not take away.
 */
export async function outOfTest(it: Pick<Installed, 'id' | 'name'>): Promise<void> {
  if (installedUnder(it.id)?.channel !== 'beta') return;
  await dropTest(it.id);
  showToast(t('testing.taken_out', { name: it.name }), 'info', 5000);
}
