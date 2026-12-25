import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PlaySheet, TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Spacing, Typography } from '@/constants/theme';
import { blockCreation, blockMaker } from '@/data/creations/gallery';
import { uninstall } from '@/data/creations/install';
import { allInstalled } from '@/data/creations/installed';
import type { Item } from '@/data/creations/model';
import { showToast } from '@/data/toast-store';
import { t } from '@/i18n';

/** To see no more of something, or of anything that somebody makes. What is installed of it goes with it. */
export function MoreSheet({ item, visible, onClose }: { item: Item; visible: boolean; onClose: () => void }) {
  const c = useTable();
  const [busy, setBusy] = useState<'it' | 'all' | null>(null);
  const block = async (what: 'it' | 'all') => {
    setBusy(what);
    try {
      if (what === 'it') await blockCreation(item.id, true);
      else await blockMaker(item.by.handle, true);
      await Promise.all(allInstalled().filter((it) => (what === 'it' ? it.id === item.id : it.by.handle === item.by.handle)).map((it) => uninstall(it.id)));
      showToast(t(what === 'it' ? 'gallery.blocked' : 'gallery.blocked_all', { name: what === 'it' ? item.name : item.by.name }), 'success');
      onClose();
    } catch {
      showToast(t('gallery.failed'), 'error');
    } finally {
      setBusy(null);
    }
  };
  return (
    <PlaySheet visible={visible} onClose={onClose} title={t('gallery.block_title')}>
      <View style={styles.body}>
        <Text style={[Typography.body, { color: c.soft }]}>{t('gallery.block_body')}</Text>
        <TableButton label={t('gallery.block_it', { name: item.name })} busy={busy === 'it'} disabled={busy === 'all'} onPress={() => void block('it')} />
        <TableButton label={t('gallery.block_all', { name: item.by.name })} busy={busy === 'all'} disabled={busy === 'it'} onPress={() => void block('all')} />
        <TableButton label={t('common.cancel')} onPress={onClose} />
      </View>
    </PlaySheet>
  );
}

const styles = StyleSheet.create({ body: { gap: Spacing.md } });
