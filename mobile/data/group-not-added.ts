import { appAlert } from '@/data/dialog-store';
import { t } from '@/i18n';

/**
 * Say who was left out of a group by their own privacy choice.
 * Returns false when everyone got in, so the caller can say so instead.
 */
export function tellNotAdded(
  notAdded: string[] | undefined,
  people: { id: string; name: string }[],
): boolean {
  if (!notAdded?.length) return false;
  const names = people.filter((p) => notAdded.includes(p.id)).map((p) => p.name);
  appAlert(
    t('group_not_added.title'),
    t('group_not_added.body', { names: names.join(', ') }),
  );
  return true;
}
