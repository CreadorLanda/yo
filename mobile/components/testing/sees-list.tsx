import type Ionicons from '@expo/vector-icons/Ionicons';

import { PointRow, Points } from '@/components/creations/permission-row';
import { useCurrentUser } from '@/data/auth-store';
import type { Sees } from '@/data/creations/testing-model';
import { t } from '@/i18n';

const ICONS = { name: 'person-outline', version: 'pricetag-outline', runs: 'pulse-outline', errors: 'bug-outline' } as const satisfies Record<Sees, keyof typeof Ionicons.glyphMap>;

/** What whoever made something will know of whoever tests it, said before the yes. */
export function SeesList({ name, sees }: { name: string; sees: readonly Sees[] }) {
  const me = useCurrentUser();
  const hints: Partial<Record<Sees, string>> = { name: t('testing.sees_name_hint', { handle: me?.username ?? '' }), runs: t('testing.sees_runs_hint'), errors: t('testing.sees_errors_hint') };
  return (
    <Points title={t('testing.will_see', { name })}>
      {sees.map((s) => <PointRow key={s} icon={ICONS[s]} title={t(`testing.sees_${s}`)} hint={hints[s]} />)}
      <PointRow off icon="chatbubble-outline" title={t('testing.sees_never')} />
    </Points>
  );
}
