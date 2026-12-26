import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SeenAs } from '@/components/creations/asking-host';
import { NeverSees, PermissionRow, permissionHint, permissionWords, Points, PointRow, Toggle } from '@/components/creations/permission-row';
import { StopNote } from '@/components/creations/stop-note';
import { CreationIcon } from '@/components/gallery/creation-icon';
import { Card, ListRow } from '@/components/gallery/list-row';
import { TitleBar } from '@/components/gallery/top-bar';
import { ModPlaces } from '@/components/mods/mod-places';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useChats } from '@/data/chat-store';
import { sayTooYoung } from '@/data/creations/flow';
import { setChatGrant, setGrant, setShown, shownTo } from '@/data/creations/grants';
import { uninstall } from '@/data/creations/install';
import { useChatGrants, useInstalled, type Installed } from '@/data/creations/installed';
import { emptyKept, keptSize } from '@/data/creations/kept';
import { PERMISSIONS, type Permission } from '@/data/creations/permissions';
import { dayOf, weight } from '@/data/creations/say';
import { acceptMore, moreOf } from '@/data/creations/updates';
import { appAlert } from '@/data/dialog-store';
import { showToast } from '@/data/toast-store';
import { getLocale, t } from '@/i18n';

/** One thing that is installed: what it may do and where, what it keeps, and taking it away. */
export default function InstalledScreen() {
  const c = useTable();
  const { id } = useLocalSearchParams<{ id: string }>();
  const here = useInstalled(id);
  // Taken away, it stays on the glass while the page leaves.
  const [last, setLast] = useState(here);
  if (here && here !== last) setLast(here);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/gallery/mine' as Href));
  useEffect(() => {
    if (!here && !last) router.replace({ pathname: '/gallery/[id]', params: { id } } as Href);
  }, [here, last, id]);
  if (!last) return <View style={[styles.screen, { backgroundColor: c.ground }]} />;
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: c.ground }]} edges={['top']}>
      <ScreenBackdrop veil={c.veil} />
      <TitleBar onBack={back} />
      <Body it={last} onGone={back} />
    </SafeAreaView>
  );
}

function Body({ it, onGone }: { it: Installed; onGone: () => void }) {
  const c = useTable();
  const lang = getLocale();
  const more = moreOf(it);
  const own = shownTo('').name;
  const of = (...when: string[]) => it.permissions.filter((p) => when.includes(PERMISSIONS[p].when));
  // One that was never answered has nothing to switch yet: it is still to be asked.
  const answered = (p: Permission) => PERMISSIONS[p].when === 'first' || !!it.grants[p];
  const once = of('first', 'room').filter((p) => p !== 'profile.basic' && answered(p));
  const inChats = of('chat');
  const always = [...of('room').filter((p) => !answered(p)), ...of('told', 'touch', 'each')];
  const remove = () =>
    appAlert(t('gallery.remove_title', { name: it.name }), t(it.kind === 'game' && it.channel === 'beta' ? 'gallery.remove_body_test' : `gallery.remove_body_${it.kind}`), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('gallery.remove'),
        style: 'destructive',
        onPress: () => void uninstall(it.id).then(() => {
          showToast(t('gallery.removed', { name: it.name }), 'success');
          onGone();
        }),
      },
    ]);
  return (
    <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
      <View style={styles.head}>
        <CreationIcon uri={it.icon} name={it.name} size={76} />
        <View style={styles.names}>
          <Text style={[Typography.h1, { color: c.text }]} accessibilityRole="header">{it.name}</Text>
          <Text style={[Typography.callout, { color: c.soft }]}>{t('gallery.by', { name: it.by.name })}</Text>
          <Text style={[Typography.caption, { color: c.soft }]}>{t('gallery.since', { release: it.release, day: dayOf(it.since, lang) })}</Text>
        </View>
      </View>
      <StopNote id={it.id} name={it.name} />
      {more ? (
        <View style={[styles.more, { backgroundColor: c.tile }]}>
          <Text style={[Typography.callout, styles.grow, { color: c.text }]}>{t('creations.more_waits', { release: it.next!.release })}</Text>
          <TableButton small tone="main" label={t('creations.more_see')} onPress={() => void acceptMore(it.id).then((done) => done || sayTooYoung(it.id, it.name))} />
        </View>
      ) : null}

      {it.kind === 'mod' ? <ModPlaces id={it.id} /> : null}
      {it.permissions.includes('profile.basic') ? (
        <View style={[styles.panel, { backgroundColor: c.tile }]}><SeenAs key={it.shown.name ?? ''} shown={it.shown} own={own} game={it.kind === 'game' ? it.id : undefined} onChange={(shown) => setShown(it.id, shown)} /></View>
      ) : null}
      {once.length || always.length ? (
        <View style={[styles.panel, { backgroundColor: c.tile }]}>
          <Points title={t('gallery.knows')}>
            {once.map((p) => <PermissionRow key={p} permission={p} hosts={it.network} on={!!it.grants[p]?.yes} onChange={(on) => setGrant(it.id, p, on)} />)}
            {always.map((p) => <PermissionRow key={p} permission={p} />)}
          </Points>
        </View>
      ) : null}
      {inChats.map((p) => <InChats key={p} it={it} permission={p} />)}
      <View style={[styles.panel, { backgroundColor: c.tile }]}><NeverSees kind={it.kind} network={it.permissions.includes('network')} /></View>

      <Room it={it} />
      <Card>
        <ListRow icon="open-outline" title={t('gallery.see_page')} onPress={() => router.push({ pathname: '/gallery/[id]', params: { id: it.id } } as Href)} />
        <ListRow icon="flag-outline" title={t('gallery.report')} onPress={() => router.push({ pathname: '/gallery/report/[id]', params: { id: it.id } } as Href)} />
        <ListRow icon="trash-outline" tone="danger" title={t('gallery.remove')} onPress={remove} />
      </Card>
    </ScrollView>
  );
}

/** What it may do chat by chat: a switch for each one where it was asked. */
function InChats({ it, permission }: { it: Installed; permission: Permission }) {
  const c = useTable();
  const { chats } = useChats();
  const grants = useChatGrants(it.id).filter((g) => g.permission === permission);
  const nameOf = (chatId: string) => {
    const chat = chats.find((x) => x.id === chatId);
    return chat?.title || t('gallery.a_chat');
  };
  return (
    <View style={[styles.panel, { backgroundColor: c.tile }]}>
      <PointRow icon={PERMISSIONS[permission].icon} title={permissionWords(permission)} hint={permissionHint(permission)} />
      {grants.length ? (
        grants.map((g) => (
          <View key={g.chatId} style={styles.chat}>
            <Text style={[Typography.body, styles.grow, { color: c.text }]} numberOfLines={1}>{nameOf(g.chatId)}</Text>
            <Toggle on={g.yes} onChange={(on) => setChatGrant(it.id, g.chatId, permission, on)} label={`${permissionWords(permission)}: ${nameOf(g.chatId)}`} />
          </View>
        ))
      ) : (
        <Text style={[Typography.callout, styles.chat, { color: c.soft }]}>{t('gallery.no_chat_yet')}</Text>
      )}
    </View>
  );
}

/** How much of the phone it takes, and what it wrote down. */
function Room({ it }: { it: Installed }) {
  const c = useTable();
  const lang = getLocale();
  const [kept, setKept] = useState<number | null>(null);
  useEffect(() => {
    let here = true;
    void keptSize(it.kind, it.id).then((n) => here && setKept(n));
    return () => {
      here = false;
    };
  }, [it.kind, it.id]);
  const empty = () =>
    appAlert(t('gallery.empty_kept_title'), t(it.kind === 'game' && it.channel === 'public' ? 'gallery.empty_kept_body_game' : 'gallery.empty_kept_body', { name: it.name }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('gallery.empty_kept'), style: 'destructive', onPress: () => void emptyKept(it.kind, it.id).then(() => setKept(0), () => showToast(t('gallery.failed'), 'error')) },
    ]);
  return (
    <Card title={t('gallery.room')}>
      <ListRow icon="cube-outline" title={t(it.kind === 'game' ? 'gallery.room_game' : 'gallery.room_files')} value={weight(it.size, lang)} />
      {kept ? (
        <ListRow icon="bookmark-outline" title={t('gallery.room_kept')} line={weight(kept, lang)}>
          <TableButton small label={t('gallery.empty_kept')} onPress={empty} />
        </ListRow>
      ) : null}
      {kept === 0 ? <ListRow icon="bookmark-outline" title={t('gallery.room_kept')} value={t('gallery.room_nothing')} /> : null}
      {kept === null ? <View style={[styles.wait, { backgroundColor: c.tile }]} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xxxl, gap: Spacing.lg },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg, paddingBottom: Spacing.sm },
  names: { flex: 1, gap: 2 },
  grow: { flex: 1 },
  more: { borderRadius: Radii.xl, padding: Spacing.lg, flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  panel: { borderRadius: Radii.xl, padding: Spacing.lg, gap: Spacing.md },
  chat: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 40, marginLeft: 38 + Spacing.md },
  wait: { height: 52 },
});
