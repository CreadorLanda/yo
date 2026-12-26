import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Chip } from '@/components/gallery/chips';
import { CreationIcon } from '@/components/gallery/creation-icon';
import { AskedNote, PlainScreen } from '@/components/gallery/plain-screen';
import { ThreadNote } from '@/components/gallery/thread-note';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { StaffGate } from '@/components/review/staff-gate';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { Waiting } from '@/data/creations/review-model';
import { sinceOf } from '@/data/creations/say';
import { useMore } from '@/hooks/use-more';
import { askQueue, useQueue } from '@/hooks/use-review';
import { getLocale, t } from '@/i18n';

type Part = 'review' | 'sample';
const NAMES: Record<Part, string> = { review: 'review.waiting', sample: 'review.sample' };

/** What waits for somebody of the team: before it is out, and a sample of what the checks let out by themselves. */
export default function QueueScreen() {
  return <StaffGate>{() => <Queue />}</StaffGate>;
}

function Queue() {
  const [part, setPart] = useState<Part>('review');
  const lists = { review: useQueue('review'), sample: useQueue('sample') };
  const asked = lists[part];
  const { again } = asked;
  // One that was decided on its own page is no longer here.
  useFocusEffect(useCallback(() => void again(), [again]));
  const { busy, more } = useMore(asked, (next) => askQueue(part, next));
  const none = part === 'review' ? 'review.none' : 'review.sample_none';
  return (
    <PlainScreen title={t('review.title')} onRefresh={() => void again()}>
      <View style={styles.parts} accessibilityRole="radiogroup">
        {(['review', 'sample'] as const).map((p) => {
          const total = lists[p].value?.total;
          return <Chip key={p} label={total ? t(`${NAMES[p]}_count`, { count: total }) : t(NAMES[p])} on={p === part} onPress={() => setPart(p)} />;
        })}
      </View>
      {!asked.value ? <AskedNote state={asked.state} again={() => void again()} /> : !asked.value.items.length ? (
        <ThreadNote how="empty" title={t(none)} body={t(`${none}_body`)} />
      ) : (
        <>
          {asked.value.items.map((it) => <One key={it.id} it={it} />)}
          {asked.value.next ? <TableButton label={t('developer.more')} busy={busy} onPress={() => void more()} /> : null}
        </>
      )}
    </PlainScreen>
  );
}

function One({ it: { item, version, by, why } }: { it: Waiting }) {
  const c = useTable();
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/developer/review/[build]', params: { build: version.build } } as Href)}
      style={({ pressed }) => [styles.card, { backgroundColor: c.tile }, pressed && styles.pressed]}
      accessibilityRole="button"
    >
      <CreationIcon uri={item.icon} name={item.name} size={58} />
      <View style={styles.words}>
        <Text style={[Typography.h3, { color: c.text }]} numberOfLines={1}>{item.name}</Text>
        <Text style={[Typography.callout, { color: c.soft }]} numberOfLines={1}>{`${t('review.of', { kind: t(`gallery.kind_${item.kind}`), name: by.name })} · ${version.release}`}</Text>
        <Text style={[Typography.caption, styles.why, { color: c.text }]}>{t(`review.why_${why}`)}</Text>
        <Text style={[Typography.caption, { color: c.soft }]}>{sinceOf(version.sent, getLocale())}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  parts: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  card: { flexDirection: 'row', gap: Spacing.md, borderRadius: Radii.xxl, padding: Spacing.lg },
  words: { flex: 1, gap: 2 },
  why: { fontWeight: '600', marginTop: 2 },
  pressed: { opacity: 0.8 },
});
