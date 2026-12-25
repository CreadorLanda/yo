import { useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';

import { Chip, ChipRow } from '@/components/gallery/chips';
import { Grid } from '@/components/gallery/grid';
import { AgeStrip } from '@/components/gallery/home-page';
import { ThreadNote } from '@/components/gallery/thread-note';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Spacing } from '@/constants/theme';
import { useDeclaredAge } from '@/data/creations/age-store';
import { CATEGORIES, type Kind } from '@/data/creations/model';
import { useGalleryList } from '@/hooks/use-gallery-list';
import { t } from '@/i18n';

/** All of one kind, by category, the most used first or the newest. */
export function KindPage({ kind, width, wanted }: { kind: Kind; width: number; wanted: boolean }) {
  const c = useTable();
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState<'used' | 'new'>('used');
  const [pulling, setPulling] = useState(false);
  const list = useGalleryList({ kind, category: category || undefined, sort }, wanted);
  const age = useDeclaredAge();
  const refresh = () => {
    setPulling(true);
    void list.refresh().finally(() => setPulling(false));
  };
  return (
    <Grid
      items={list.items}
      place={`${kind}-${category}-${sort}`}
      width={width}
      state={list.state}
      onMore={list.more}
      header={
        <View style={styles.head}>
          <ChipRow value={category} onChange={(id) => setCategory(id === category ? '' : id)} options={[{ id: '', label: t('gallery.cat_all') }, ...CATEGORIES[kind].map((id) => ({ id, label: t(`gallery.cat_${id}`) }))]}>
            <Chip radio={false} icon="swap-vertical" label={t(`gallery.sort_${sort}`)} on={false} onPress={() => setSort(sort === 'used' ? 'new' : 'used')} />
          </ChipRow>
          {age ? null : <AgeStrip />}
        </View>
      }
      empty={
        list.state === 'away' ? (
          <ThreadNote how="broken" title={t('gallery.away_title')} body={t('gallery.away_body')}>
            <TableButton label={t('gallery.again')} tone="main" busy={pulling} onPress={refresh} />
          </ThreadNote>
        ) : (
          <ThreadNote how="empty" title={t('gallery.empty_title')} body={t('gallery.empty_body')} />
        )
      }
      refreshControl={<RefreshControl refreshing={pulling} onRefresh={refresh} tintColor={c.soft} colors={[c.main]} />}
    />
  );
}

/** What a search finds, in the kind that is open or in all of them. */
export function Found({ q, kind, width }: { q: string; kind?: Kind; width: number }) {
  const list = useGalleryList({ q, kind });
  return (
    <Grid
      items={list.items}
      place={`found-${kind ?? ''}-${q}`}
      width={width}
      state={list.state}
      onMore={list.more}
      style={styles.found}
      empty={
        list.state === 'away' ? (
          <ThreadNote how="broken" title={t('gallery.away_title')} body={t('gallery.away_body')} />
        ) : (
          <ThreadNote how="empty" title={t('gallery.not_found', { q })} body={t('gallery.not_found_body')} />
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  head: { gap: Spacing.lg, paddingTop: Spacing.xs, paddingBottom: Spacing.lg },
  found: { paddingTop: Spacing.sm },
});
