import { ApiError } from '@/data/api/client';
import { acceptInvite, acceptTesting, leaveTesting } from '@/data/api/testing';
import { allowTests } from '@/data/creations/dev-mode';
import { stopBringing } from '@/data/creations/flow';
import { uninstall } from '@/data/creations/install';
import { installedUnder, type Installed } from '@/data/creations/installed';
import { dropRuns } from '@/data/creations/runs';
import { stopped } from '@/data/creations/running';
import { holdAccount } from '@/data/creations/sitting';
import { showToast } from '@/data/toast-store';
import { t } from '@/i18n';

/** Says yes to testing something, by the link it came in or by its id. With it goes that things under test may run on this phone. */
export async function joinTest(id: string, code?: string): Promise<void> {
  const held = holdAccount();
  await (code ? acceptInvite(code) : acceptTesting(id));
  if (!held.aborted) allowTests(true);
}

const leaving = new Set<string>();
/** The socket says that a test is over also to the phone that is leaving it. */
export const isLeaving = (id: string): boolean => leaving.has(id);

/** Leaves a test, or says no to an invitation. The version that was only for whoever tests goes from the phone. */
export async function leaveTest(id: string): Promise<void> {
  const held = holdAccount();
  leaving.add(id);
  try {
    await leaveTesting(id).catch((e: unknown) => {
      // They were out of it already.
      if (!(e instanceof ApiError) || e.status !== 404 || e.code !== 'not_found') throw e;
    });
    if (held.aborted) return;
    stopBringing(id);
    await dropTest(id);
  } finally {
    leaving.delete(id);
  }
}

/** Its test version goes from the phone, whoever ended it. */
export async function dropTest(id: string): Promise<void> {
  dropRuns(id);
  if (installedUnder(id)?.channel === 'beta') await uninstall(id);
}

/**
 * The server has no test of it for this person. When it is off for a reason of
 * its own, as when its creator took that version back, that is why: it stays as
 * it is, and the next version takes its place.
 */
export async function outOfTest(it: Installed): Promise<void> {
  if (!stopped(it)) await takenOut(it);
}

/** It is over, or they were taken out of it. It goes, and they hear why something is gone that they did not take away. */
export async function takenOut(it: Pick<Installed, 'id' | 'name'>): Promise<void> {
  if (installedUnder(it.id)?.channel !== 'beta') return;
  stopBringing(it.id);
  await dropTest(it.id);
  showToast(t('testing.taken_out', { name: it.name }), 'info', 5000);
}
