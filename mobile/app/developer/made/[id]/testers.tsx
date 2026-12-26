import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';

import { DaysChart } from '@/components/developer/days-chart';
import { DevGate } from '@/components/developer/dev-gate';
import { Card, ListRow } from '@/components/gallery/list-row';
import { AskedNote, PlainScreen } from '@/components/gallery/plain-screen';
import { ThreadNote } from '@/components/gallery/thread-note';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Avatar } from '@/components/ui/avatar';
import { PeoplePicker } from '@/components/ui/people-picker';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { endInvite, getNumbers, inviteTester, listInvites, listTesters, makeInvite, removeTester } from '@/data/api/creators';
import { dayOf, lasting, sinceOf } from '@/data/creations/say';
import { readInvite, readInvites, readTesters, readUsage, TESTERS_MOST, type Invite, type Tester } from '@/data/creations/studio-model';
import { appAlert } from '@/data/dialog-store';
import { showToast } from '@/data/toast-store';
import { useAsked } from '@/hooks/use-asked';
import { useMade } from '@/hooks/use-studio';
import { getLocale, t } from '@/i18n';

/** How many a link lets in, and for how long. */
const LINK = { uses: 20, days: 7 };

/** Who tries it before everybody else, how it runs with each, and the two ways of asking somebody in. */
export default function TestersScreen() {
  return <DevGate><Testers /></DevGate>;
}

function Testers() {
  const c = useTable();
  const { id } = useLocalSearchParams<{ id: string }>();
  const made = useMade(id);
  const asked = useAsked(`testers ${id}`, async () => readTesters(await listTesters(id)));
  const invites = useAsked(`invites ${id}`, async () => readInvites(await listInvites(id)));
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const usage = useAsked(`usage ${id}`, async () => readUsage(await getNumbers(id), Date.now()));
  const again = () => void Promise.all([asked.again(), invites.again(), usage.again()]);
  const failed = () => showToast(t('gallery.failed'), 'error');

  const invite = async (usernames: string[]) => {
    const all = await Promise.allSettled(usernames.map((name) => inviteTester(id, name)));
    const sent = all.filter((r) => r.status === 'fulfilled').length;
    if (sent) showToast(t(sent === 1 ? 'developer.invited_one' : 'developer.invited', { count: sent }), 'success');
    if (sent < all.length) failed();
    await asked.again();
  };
  const share = (link: string) => Share.share({ message: t('developer.link_words', { name: made.value?.name ?? '', link }) }).catch(() => {});
  const link = async () => {
    setBusy(true);
    try {
      const it = readInvite(await makeInvite(id, LINK));
      if (!it) throw new Error('unreadable');
      invites.set((was) => [it, ...was]);
      await share(it.link);
    } catch {
      failed();
    } finally {
      setBusy(false);
    }
  };
  const end = (it: Invite) =>
    appAlert(t('developer.link_end_title'), t('developer.link_end_body'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('developer.link_end'),
        style: 'destructive',
        onPress: () => {
          invites.set((was) => was.filter((x) => x.code !== it.code));
          endInvite(id, it.code).catch(() => {
            failed();
            void invites.again();
          });
        },
      },
    ]);
  const remove = (it: Tester) =>
    appAlert(t('developer.tester_out_title', { name: it.name }), t('developer.tester_out_body'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('developer.tester_out'),
        style: 'destructive',
        onPress: () => {
          asked.set((was) => was.filter((x) => x.id !== it.id));
          removeTester(id, it.id).catch(() => {
            failed();
            void asked.again();
          });
        },
      },
    ]);

  const all = asked.value ?? [];
  const beta = made.value?.versions.some((v) => v.channel === 'beta');
  return (
    <PlainScreen
      title={t('developer.testers')}
      onRefresh={again}
      foot={
        <View style={styles.ways}>
          <View style={styles.grow}><TableButton tone="main" label={t('developer.invite')} onPress={() => setPicking(true)} /></View>
          <View style={styles.grow}><TableButton label={t('developer.link')} busy={busy} onPress={() => void link()} /></View>
        </View>
      }
    >
      {made.value && !beta ? <Text style={[Typography.callout, styles.middle, { color: c.text }]}>{t('developer.no_beta')}</Text> : null}
      {!asked.value ? (
        <AskedNote state={asked.state} again={again} />
      ) : !all.length ? (
        <ThreadNote how="empty" title={t('developer.testers_none')} body={t('developer.testers_none_body')} />
      ) : (
        <>
          {usage.value?.some((d) => d.opened) ? <View style={[styles.usage, { backgroundColor: c.tile }]}><DaysChart days={usage.value} /></View> : null}
          <Card title={t('developer.testers_of', { count: all.length, most: TESTERS_MOST })}>
            {all.map((it) => <TesterRow key={it.id} it={it} onOut={() => remove(it)} />)}
          </Card>
        </>
      )}
      {invites.value?.length ? (
        <Card title={t('developer.links')}>
          {invites.value.map((it) => (
            <ListRow key={it.code} icon="link-outline" title={t('developer.link_used', { used: it.used, uses: it.uses })} line={it.ends ? t('developer.link_until', { day: dayOf(it.ends, getLocale()) }) : undefined}>
              <View style={styles.pair}>
                <TableButton small label={t('developer.link_send')} onPress={() => void share(it.link)} />
                <TableButton small label={t('developer.link_end')} onPress={() => end(it)} />
              </View>
            </ListRow>
          ))}
        </Card>
      ) : null}
      <PeoplePicker
        visible={picking}
        title={t('developer.invite')}
        confirmLabel={t('developer.invite_yes')}
        excludeIds={all.map((it) => it.id)}
        onClose={() => setPicking(false)}
        onConfirm={(people) => {
          setPicking(false);
          void invite(people.map((p) => p.username));
        }}
      />
    </PlainScreen>
  );
}

function TesterRow({ it, onOut }: { it: Tester; onOut: () => void }) {
  const lang = getLocale();
  const line = it.state === 'invited'
    ? t('developer.tester_waits')
    : [
        it.release,
        it.opened ? t(it.opened === 1 ? 'developer.tester_opened_one' : 'developer.tester_opened', { count: it.opened, time: lasting(it.seconds) }) : t('developer.tester_never'),
        it.fps ? t('developer.per_second', { count: it.fps }) : '',
        it.device ?? '',
        it.seen ? sinceOf(it.seen, lang) : '',
      ].filter(Boolean).join(' · ');
  return (
    <ListRow lead={<Avatar uri={it.avatar} id={it.id} username={it.username} size={42} />} title={it.name} line={line}>
      <TableButton small label={t('developer.tester_out')} onPress={onOut} />
    </ListRow>
  );
}

const styles = StyleSheet.create({
  ways: { flexDirection: 'row', gap: Spacing.sm },
  usage: { borderRadius: Radii.xxl, padding: Spacing.lg },
  pair: { flexDirection: 'row', gap: Spacing.xs },
  grow: { flex: 1 },
  middle: { textAlign: 'center' },
});
