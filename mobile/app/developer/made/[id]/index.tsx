import { useFocusEffect } from '@react-navigation/native';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { Toggle } from '@/components/creations/permission-row';
import { DevGate } from '@/components/developer/dev-gate';
import { stateOf } from '@/components/developer/made-card';
import { VersionCard } from '@/components/developer/version-card';
import { CreationIcon } from '@/components/gallery/creation-icon';
import { Card, ListRow } from '@/components/gallery/list-row';
import { AskedNote, PlainScreen } from '@/components/gallery/plain-screen';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { setListed } from '@/data/api/creators';
import { dayOf, many } from '@/data/creations/say';
import type { Mine } from '@/data/creations/studio-model';
import { showToast } from '@/data/toast-store';
import { useMade } from '@/hooks/use-studio';
import { getLocale, t } from '@/i18n';

const VERSIONS_SHOWN = 6;

/** One thing somebody made: where its versions are, who uses it, and what came back. */
export default function MadeScreen() {
  return <DevGate><Made /></DevGate>;
}

function Made() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const asked = useMade(id);
  const { again } = asked;
  useFocusEffect(useCallback(() => void again(), [again]));
  return (
    <PlainScreen title={asked.value?.name} onRefresh={() => void again()}>
      {asked.value ? <Body it={asked.value} again={again} onListed={(listed) => asked.set((was) => ({ ...was, listed }))} /> : <AskedNote state={asked.state} again={() => void again()} />}
    </PlainScreen>
  );
}

function Body({ it, again, onListed }: { it: Mine; again: () => Promise<void>; onListed: (listed: boolean) => void }) {
  const c = useTable();
  const lang = getLocale();
  const go = (page: string) => router.push({ pathname: `/developer/made/[id]/${page}`, params: { id: it.id } } as unknown as Href);
  const toGallery = it.versions.find((v) => v.channel === 'public');
  const forTests = it.versions.find((v) => v.channel === 'beta' && v.state !== 'expired' && v.state !== 'withdrawn');
  // The two roads there are, the one that moved last above the other.
  const shown = [forTests, toGallery].filter((v) => v !== undefined).sort((a, b) => b.sent - a.sent);
  const others = it.versions.filter((v) => !shown.includes(v));
  const list = (listed: boolean) => {
    onListed(listed);
    setListed(it.id, listed).catch(() => {
      onListed(!listed);
      showToast(t('gallery.failed'), 'error');
    });
  };
  return (
    <>
      <View style={styles.head}>
        <CreationIcon uri={it.item?.icon} name={it.name} size={72} />
        <View style={styles.names}>
          <Text style={[Typography.h1, { color: c.text }]} accessibilityRole="header">{it.name}</Text>
          <Text style={[Typography.callout, { color: c.soft }]}>{`${t(`gallery.kind_${it.kind}`)} · ${it.id}`}</Text>
        </View>
      </View>
      {shown.map((v) => <VersionCard key={v.build} v={v} id={it.id} name={it.name} onChanged={again} />)}
      {it.off ? (
        <View style={[styles.off, { backgroundColor: c.quiet }]}>
          <Text style={[Typography.bodyStrong, { color: c.text }]}>{t('developer.off_title')}</Text>
          {it.off.reason ? <Text style={[Typography.body, { color: c.text }]} selectable>{it.off.reason}</Text> : null}
          <Text style={[Typography.callout, { color: c.soft }]}>{t('developer.off_body')}</Text>
          <View style={styles.way}><TableButton small label={t('developer.answer')} onPress={() => router.push({ pathname: '/developer/answer', params: { creation: it.id, name: it.name } } as Href)} /></View>
        </View>
      ) : null}
      {it.now ? (
        <View style={[styles.users, { backgroundColor: c.tile }]}>
          <Text style={[Typography.display, { color: c.text }]}>{many(it.counts.users, lang)}</Text>
          <Text style={[Typography.callout, { color: c.soft }]}>{t(it.counts.users === 1 ? 'developer.users_one' : 'developer.users')}</Text>
        </View>
      ) : null}
      <Card>
        <ListRow icon="people-outline" title={t('developer.testers')} value={String(it.counts.testers)} onPress={() => go('testers')} />
        <ListRow icon="bug-outline" title={t('developer.errors')} value={String(it.counts.errors)} onPress={() => go('errors')} />
        <ListRow icon="chatbubble-ellipses-outline" title={t('developer.comments')} value={String(it.counts.feedback)} onPress={() => go('comments')} />
      </Card>
      {it.now ? (
        <Card foot={t('developer.listed_foot')}>
          <ListRow icon="storefront-outline" title={t('developer.listed')}><Toggle on={it.listed} onChange={list} label={t('developer.listed')} /></ListRow>
          <ListRow icon="open-outline" title={t('gallery.see_page')} onPress={() => router.push({ pathname: '/gallery/[id]', params: { id: it.id } } as Href)} />
        </Card>
      ) : null}
      {others.length ? (
        <Card title={t('developer.older')}>
          {others.slice(0, VERSIONS_SHOWN).map((v) => (
            <ListRow key={v.build} title={v.release} line={`${stateOf(v)} · ${dayOf(v.published || v.sent, lang)}`} onPress={() => router.push({ pathname: '/developer/made/[id]/version', params: { id: it.id, build: v.build } } as Href)} />
          ))}
        </Card>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg },
  names: { flex: 1, gap: 2 },
  users: { borderRadius: Radii.xxl, padding: Spacing.lg },
  way: { alignSelf: 'flex-start', marginTop: Spacing.sm },
  off: { borderRadius: Radii.xl, padding: Spacing.lg, gap: Spacing.xs },
});
