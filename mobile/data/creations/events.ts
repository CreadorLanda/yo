import { installedUnder } from '@/data/creations/installed';
import { isCreationId, isRaw } from '@/data/creations/model';
import { hearOffList } from '@/data/creations/off-list';
import { isLeaving, takenOut } from '@/data/creations/testing';
import { tellMissing } from '@/hooks/use-asked';

/** What the socket says about what people make. False when it is about something else. */
export function handleCreationsEvent(type: unknown, payload: unknown): boolean {
  if (type === 'creations.revoked') hearOffList(payload);
  else if (type === 'testing.over') {
    const id = isRaw(payload) ? payload.creation : null;
    // Whoever left on this phone hears that they did, and not that somebody took them out.
    if (!isCreationId(id) || isLeaving(id)) return true;
    tellMissing(`test ${id}`, 'not_found');
    const it = installedUnder(id);
    if (it) void takenOut(it);
  } else return false;
  return true;
}
