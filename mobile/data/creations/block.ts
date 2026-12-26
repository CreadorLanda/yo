import { stopBringing, stopBringingOf } from '@/data/creations/flow';
import { blockCreation, blockMaker } from '@/data/creations/gallery';
import { uninstall } from '@/data/creations/install';
import { allInstalled } from '@/data/creations/installed';
import { holdAccount } from '@/data/creations/sitting';

/**
 * To see no more of something, or of anything that somebody makes: the same
 * wherever it is asked. What is installed of it goes from the phone, and what
 * was on its way does not come.
 */
export async function blockThis(what: { id: string } | { handle: string }): Promise<void> {
  const held = holdAccount();
  await ('id' in what ? blockCreation(what.id, true) : blockMaker(what.handle, true));
  if (held.aborted) return;
  if ('id' in what) stopBringing(what.id);
  else stopBringingOf(what.handle);
  await Promise.all(allInstalled().filter((it) => ('id' in what ? it.id === what.id : it.by.handle === what.handle)).map((it) => uninstall(it.id)));
}
