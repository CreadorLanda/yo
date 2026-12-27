import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MyCharacter } from '@/components/character/my-character';
import { Chip } from '@/components/gallery/chips';
import { CreationIcon } from '@/components/gallery/creation-icon';
import { Card, ListRow } from '@/components/gallery/list-row';
import { MainPill } from '@/components/gallery/main-button';
import { ThreadNote } from '@/components/gallery/thread-note';
import { TitleBar } from '@/components/gallery/top-bar';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Spacing } from '@/constants/theme';
import { settled } from '@/data/creations/age';
import { useDeclaredAge } from '@/data/creations/age-store';
import { askedAge } from '@/data/creations/asking';
import { askBlocked, askFavorites, blockCreation, blockMaker } from '@/data/creations/gallery';
import { useAllInstalled, type Installed } from '@/data/creations/installed';
import { KINDS, type Item, type Kind, type Maker } from '@/data/creations/model';
import { useStop } from '@/data/creations/running';
import { moreOf } from '@/data/creations/updates';
import { showToast } from '@/data/toast-store';
import { t } from '@/i18n';

type Part = 'installed' | 'favorites' | 'blocked';
const PARTS: readonly Part[] = ['installed', 'favorites', 'blocked'];

/** What this person has from the gallery: installed on this phone, kept for later, and what they wanted to see no more of. */
export default function MineScreen() {
  const c = useTable();
  const [part, setPart] = useState<Part>('installed');
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: c.ground }]} edges={['top']}>
      <ScreenBackdrop veil={c.veil} />
      <TitleBar title={t('gallery.mine')} onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <View style={styles.parts} accessibilityRole="radiogroup">
        {PARTS.map((p) => <Chip key={p} label={t(`gallery.mine_${p}`)} on={p === part} onPress={() => setPart(p)} />)}
      </View>
      {part === 'installed' ? <Here /> : part === 'favorites' ? <Favorites /> : <Blocked />}
    </SafeAreaView>
  );
}

function Here() {
  const all = useAllInstalled();
  const age = useDeclaredAge();
  const year = age ? settled(age, Date.now()).year : null;
  return (
    <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
      <MyCharacter where="mine" />
      {all.length ? null : (
        <ThreadNote how="empty" title={t('gallery.mine_none')} body={t('gallery.mine_none_body')}>
          <TableButton tone="main" label={t('gallery.mine_look')} onPress={() => router.navigate('/gallery' as Href)} />
        </ThreadNote>
      )}
      {KINDS.map((kind: Kind) => {
        const some = all.filter((it) => it.kind === kind);
        return some.length ? <Card key={kind} title={t(`gallery.tab_${kind}`)}>{some.map((it) => <HereRow key={it.id} it={it} />)}</Card> : null;
      })}
      <Card>
        <ListRow icon="flask-outline" title={t('gallery.mine_testing')} onPress={() => router.push('/testing' as Href)} />
        <ListRow icon="calendar-outline" title={t('gallery.mine_age')} value={year ? String(year) : t('gallery.mine_age_none')} onPress={() => void askedAge()} />
      </Card>
    </ScrollView>
  );
}

function HereRow({ it }: { it: Installed }) {
  const stop = useStop(it.id);
  const asks = !!moreOf(it);
  const line = stop ? t(`creations.state_${stop.why}`) : asks ? t('creations.state_asks') : t('gallery.by', { name: it.by.name });
  return (
    <ListRow
      lead={<CreationIcon uri={it.icon} name={it.name} size={46} />}
      title={it.name}
      line={it.channel === 'public' ? line : `${t('creations.under_test')} · ${line}`}
      strong={!!stop || asks}
      onPress={() => router.push({ pathname: '/gallery/mine/[id]', params: { id: it.id } } as Href)}
    />
  );
}

/** A list that the server keeps for this person. */
function useAsked<T>(ask: () => Promise<T>): { found: T | null; away: boolean; again: () => void } {
  const [found, setFound] = useState<T | null>(null);
  const [away, setAway] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let here = true;
    ask().then((it) => here && setFound(it), () => here && setAway(true));
    return () => {
      here = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- asked once, and again when the person says so
  }, [attempt]);
  return { found, away, again: () => { setAway(false); setAttempt((n) => n + 1); } };
}

function Away({ again }: { again: () => void }) {
  return (
    <ThreadNote how="broken" title={t('gallery.away_title')} body={t('gallery.away_body')}>
      <TableButton tone="main" label={t('gallery.again')} onPress={again} />
    </ThreadNote>
  );
}

function Favorites() {
  const { found, away, again } = useAsked(askFavorites);
  if (away) return <Away again={again} />;
  if (!found) return <ThreadNote how="waiting" />;
  if (!found.length) return <ThreadNote how="empty" title={t('gallery.favorites_none')} body={t('gallery.favorites_none_body')} />;
  return (
    <ScrollView contentContainerStyle={styles.body}>
      <Card>{found.map((it: Item) => (
        <ListRow key={it.id} lead={<CreationIcon uri={it.icon} name={it.name} size={46} />} title={it.name} line={`${t(`gallery.kind_${it.kind}`)} · ${it.by.name}`} onPress={() => router.push({ pathname: '/gallery/[id]', params: { id: it.id } } as Href)}>
          <MainPill item={it} spot={{ place: 'favorites', id: it.id }} />
        </ListRow>
      ))}</Card>
    </ScrollView>
  );
}

function Blocked() {
  const { found, away, again } = useAsked(askBlocked);
  const [gone, setGone] = useState<readonly string[]>([]);
  if (away) return <Away again={again} />;
  if (!found) return <ThreadNote how="waiting" />;
  const unblock = (key: string, does: Promise<void>) => void does.then(() => setGone((was) => [...was, key]), () => showToast(t('gallery.failed'), 'error'));
  const items = found.items.filter((it) => !gone.includes(it.id));
  const makers = found.makers.filter((m) => !gone.includes(`@${m.handle}`));
  if (!items.length && !makers.length) return <ThreadNote how="empty" title={t('gallery.blocked_none')} body={t('gallery.blocked_none_body')} />;
  return (
    <ScrollView contentContainerStyle={styles.body}>
      <Card title={t('gallery.blocked_makers')}>{makers.map((m: Maker) => (
        <ListRow key={m.handle} title={m.name} line={`@${m.handle}`}><TableButton small label={t('gallery.unblock')} onPress={() => unblock(`@${m.handle}`, blockMaker(m.handle, false))} /></ListRow>
      ))}</Card>
      <Card title={t('gallery.blocked_items')}>{items.map((it: Item) => (
        <ListRow key={it.id} lead={<CreationIcon uri={it.icon} name={it.name} size={40} />} title={it.name} line={it.by.name}><TableButton small label={t('gallery.unblock')} onPress={() => unblock(it.id, blockCreation(it.id, false))} /></ListRow>
      ))}</Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  parts: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, paddingHorizontal: Spacing.lg, paddingBottom: Spacing.md },
  body: { width: '100%', maxWidth: 640, alignSelf: 'center', padding: Spacing.lg, paddingBottom: Spacing.xxxl, gap: Spacing.xl },
});
