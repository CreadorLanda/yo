import { StyleSheet, View } from 'react-native';

import { SeenAs } from '@/components/creations/asking-host';
import { NeverSees, PermissionRow, Points } from '@/components/creations/permission-row';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Spacing, Typography } from '@/constants/theme';
import { askedFirst } from '@/data/creations/asking';
import { setGrant, setShown, shownTo } from '@/data/creations/grants';
import { useInstalled } from '@/data/creations/installed';
import type { Creation } from '@/data/creations/model';
import { PERMISSIONS } from '@/data/creations/permissions';
import { t } from '@/i18n';

/** What it may do, with a switch for each thing, for whoever makes it to see how it takes a no. */
export function MayView({ id, creation, onSheet }: { id: string; creation: Creation; /** The sheet of the first time comes up in the place of this one. */ onSheet: () => void }) {
  const c = useTable();
  const it = useInstalled(id);
  if (!it) return null;
  const seen = it.permissions.includes('profile.basic');
  const switched = it.permissions.filter((p) => p !== 'profile.basic' && (PERMISSIONS[p].when === 'first' || it.grants[p]));
  const others = it.permissions.filter((p) => p !== 'profile.basic' && !switched.includes(p));
  const first = () => {
    onSheet();
    // What it asks for is what was sealed, and its name the one that is in the package.
    void askedFirst({ ...creation, name: it.name, about: it.about, permissions: it.permissions, network: it.network, ...(it.icon ? { icon: it.icon } : {}) });
  };
  return (
    <View style={styles.view}>
      {it.permissions.length ? null : <Text style={[Typography.body, { color: c.text }]}>{t(`gallery.knows_nothing_${it.kind}`)}</Text>}
      {seen ? <SeenAs key={it.shown.name ?? ''} shown={it.shown} own={shownTo('').name} game={it.kind === 'game' ? id : undefined} onChange={(shown) => setShown(id, shown)} /> : null}
      {switched.length ? (
        <Points title={t('developer.may_now')}>
          {switched.map((p) => <PermissionRow key={p} permission={p} hosts={it.network} on={!!it.grants[p]?.yes} onChange={(on) => setGrant(id, p, on)} />)}
        </Points>
      ) : null}
      {others.length ? <Points title={t('creations.asks_later')}>{others.map((p) => <PermissionRow key={p} permission={p} />)}</Points> : null}
      <NeverSees line kind={it.kind} network={it.permissions.includes('network')} />
      {it.permissions.length ? <TableButton label={t('developer.may_first')} onPress={first} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ view: { gap: Spacing.xl } });
