import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DevGate } from '@/components/developer/dev-gate';
import { AskedNote, PlainScreen } from '@/components/gallery/plain-screen';
import { ThreadNote } from '@/components/gallery/thread-note';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { ShotPicture } from '@/components/developer/shot-picture';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { listComments } from '@/data/api/creators';
import { sinceOf } from '@/data/creations/say';
import { readComments, type Comment } from '@/data/creations/studio-model';
import { showToast } from '@/data/toast-store';
import { useAsked } from '@/hooks/use-asked';
import { getLocale, t } from '@/i18n';

/** What the people who test it had to say, with the picture of their screen when they sent one. */
export default function CommentsScreen() {
  return <DevGate><Comments /></DevGate>;
}

function Comments() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const asked = useAsked(`comments ${id}`, async () => readComments(await listComments(id)));
  const [busy, setBusy] = useState(false);
  const more = async () => {
    const next = asked.value?.next;
    if (!next) return;
    setBusy(true);
    try {
      const page = readComments(await listComments(id, next));
      asked.set((was) => ({ items: [...was.items, ...page.items.filter((it) => !was.items.some((x) => x.id === it.id))], next: page.next }));
    } catch {
      showToast(t('gallery.failed'), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <PlainScreen title={t('developer.comments')} onRefresh={() => void asked.again()}>
      {!asked.value ? <AskedNote state={asked.state} again={() => void asked.again()} /> : !asked.value.items.length ? (
        <ThreadNote how="empty" title={t('developer.comments_none')} body={t('developer.comments_none_body')} />
      ) : (
        <>
          {asked.value.items.map((it) => <One key={it.id} it={it} />)}
          {asked.value.next ? <TableButton label={t('developer.more')} busy={busy} onPress={() => void more()} /> : null}
        </>
      )}
    </PlainScreen>
  );
}

function One({ it }: { it: Comment }) {
  const c = useTable();
  return (
    <View style={[styles.card, { backgroundColor: c.tile }]}>
      <View style={styles.head}>
        <Avatar uri={it.by.avatar} id={it.by.id} username={it.by.username} size={40} />
        <View style={styles.grow}>
          <Text style={[Typography.bodyStrong, { color: c.text }]} numberOfLines={1}>{it.by.name}</Text>
          <Text style={[Typography.caption, { color: c.soft }]} numberOfLines={2}>{[it.release, it.device, sinceOf(it.at, getLocale())].filter(Boolean).join(' · ')}</Text>
        </View>
      </View>
      {it.text ? <Text style={[Typography.body, { color: c.text }]} selectable>{it.text}</Text> : null}
      {it.picture ? <ShotPicture uri={it.picture} label={t('developer.shot_of', { name: it.by.name })} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radii.xl, padding: Spacing.lg, gap: Spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  grow: { flex: 1 },
});
