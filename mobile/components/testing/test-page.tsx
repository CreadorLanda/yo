import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router, type Href } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { StopNote } from '@/components/creations/stop-note';
import { TestMark } from '@/components/creations/test-mark';
import { AgeNote, useHeldByAge } from '@/components/gallery/age-note';
import { Card, ListRow } from '@/components/gallery/list-row';
import { MainButton } from '@/components/gallery/main-button';
import { AskedNote, goBack, PlainScreen } from '@/components/gallery/plain-screen';
import { Scene } from '@/components/gallery/scene';
import { overWords } from '@/components/gallery/scene-shape';
import { ThreadNote } from '@/components/gallery/thread-note';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { HeldOut } from '@/components/testing/held-out';
import { SeesList } from '@/components/testing/sees-list';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { ApiError } from '@/data/api/client';
import { tileOf } from '@/data/creations/browse';
import { installedUnder, useInstalled } from '@/data/creations/installed';
import { said } from '@/data/creations/model';
import { dayOf } from '@/data/creations/say';
import { joinTest, leaveTest, outOfTest } from '@/data/creations/testing';
import { SEES, type Sees, type Trial } from '@/data/creations/testing-model';
import { appAlert } from '@/data/dialog-store';
import { showToast } from '@/data/toast-store';
import { useInvitation, useTest } from '@/hooks/use-testing';
import { useSpot } from '@/hooks/use-zoom-from';
import { getLocale, t } from '@/i18n';

const PLACE = 'testing';
const ACROSS = 640;

/**
 * Something that nobody of the team has looked at yet, from the invitation to
 * the day it ends. What its creator will know is said before the yes, and the
 * same page is then where it is opened, commented on and left.
 */
export function TestPage({ id, code = '' }: { id?: string; code?: string }) {
  const invitation = useInvitation(code);
  const [joined, setJoined] = useState(false);
  const from = invitation.value;
  const theirs = id ?? from?.item.id ?? '';
  const inside = !!id || joined || !!from?.in;
  const own = useTest(theirs, inside);
  const trial: Trial | null = own.value ?? (from ? { item: from.item, release: from.item.release, build: '', ends: from.ends, notes: from.notes, state: inside ? 'in' : 'invited' } : null);
  const held = useHeldByAge(trial?.item ?? null);
  const [leaving, setLeaving] = useState(false);
  const leave = async () => {
    setLeaving(true);
    try {
      await leaveTest(theirs);
      showToast(t('testing.left'), 'success');
      goBack();
    } catch {
      showToast(t('gallery.failed'), 'error');
      setLeaving(false);
    }
  };

  // The version may still be on this phone, from before it was over.
  const over = own.state === 'missing' && own.why === 'not_found' && !!theirs;
  useEffect(() => {
    const it = over ? installedUnder(theirs) : undefined;
    if (it) void outOfTest(it);
  }, [over, theirs]);

  if (held && trial) return <PlainScreen title={t('testing.title')}><AgeNote item={trial.item} /></PlainScreen>;
  if (!trial || own.state === 'missing') {
    const asked = id || inside ? own : invitation;
    const off = asked.why === 'testing_off';
    return (
      <PlainScreen title={t('testing.title')}>
        <AskedNote
          state={asked.state}
          again={() => void asked.again()}
          title={t(off ? 'testing.off_title' : id || inside ? 'testing.over_title' : 'testing.gone_title')}
          body={t(off ? 'testing.off_body' : id || inside ? 'testing.over_body' : 'testing.gone_body')}
        >
          {over ? <TableButton label={t('testing.leave')} busy={leaving} onPress={() => void leave()} /> : null}
        </AskedNote>
      </PlainScreen>
    );
  }
  return trial.state === 'in' ? (
    <Inside trial={trial} />
  ) : (
    <Invited
      trial={trial}
      sees={from?.sees ?? SEES}
      code={code}
      onIn={() => {
        if (id) own.set((was) => ({ ...was, state: 'in' }));
        else setJoined(true);
      }}
    />
  );
}

/** What it is, with the mark of what nobody looked at over its picture. */
function Head({ trial, small, children }: { trial: Trial; /** There is something to read under it before anything is said. */ small?: boolean; children?: ReactNode }) {
  const c = useTable();
  const glass = useWindowDimensions();
  const { item } = trial;
  const w = Math.min(glass.width, ACROSS) - Spacing.lg * 2;
  const spot = useSpot(tileOf(PLACE, item.id), Radii.xxl);
  return (
    <View style={styles.head}>
      <View ref={spot} collapsable={false} style={styles.scene}>
        <Scene item={item} w={w} h={Math.round(overWords(w, glass) * (small ? 0.62 : 1))} />
        <View style={styles.mark}><TestMark over /></View>
      </View>
      {children}
      <Text style={[Typography.display, { color: c.text }]} accessibilityRole="header">{item.name}</Text>
      <Text style={[Typography.body, { color: c.soft }]}>{said(item.about, getLocale())}</Text>
    </View>
  );
}

const versionOf = (trial: Trial) => [t('testing.version', { release: trial.release }), trial.ends ? t('testing.until', { day: dayOf(trial.ends, getLocale()) }) : ''].filter(Boolean).join(' · ');

/** What its creator wants to hear about, in their words. */
function Asks({ notes }: { notes?: string }) {
  const c = useTable();
  if (!notes) return null;
  return (
    <View style={[styles.panel, { backgroundColor: c.tile }]}>
      <Text style={[Typography.label, { color: c.soft }]} accessibilityRole="header">{t('testing.asks')}</Text>
      <Text style={[Typography.body, { color: c.text }]}>{notes}</Text>
    </View>
  );
}

function Invited({ trial, sees, code, onIn }: { trial: Trial; sees: readonly Sees[]; code: string; onIn: () => void }) {
  const c = useTable();
  const { item } = trial;
  const [busy, setBusy] = useState<'join' | 'refuse' | null>(null);
  const [tied, setTied] = useState(false);
  const join = async () => {
    setBusy('join');
    try {
      await joinTest(item.id, code);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      // The thread is tied before the page says something else.
      setTied(true);
      setTimeout(onIn, TIES_MS);
    } catch (e) {
      const word = e instanceof ApiError ? e.code : '';
      showToast(t(word === 'too_many' ? 'testing.full' : word === 'not_found' ? 'testing.gone_title' : word === 'testing_off' ? 'testing.off_title' : 'gallery.failed'), 'error', 4200);
      setBusy(null);
    }
  };
  const refuse = async () => {
    // A link is nobody's in particular: there is nothing to say no to.
    if (code) return goBack();
    setBusy('refuse');
    try {
      await leaveTest(item.id);
      showToast(t('testing.refused'), 'success');
      goBack();
    } catch {
      showToast(t('gallery.failed'), 'error');
      setBusy(null);
    }
  };
  return (
    <PlainScreen>
      <Head trial={trial} small>
        <View style={styles.held}><HeldOut by={item.by} tied={tied} /></View>
        <Text style={[Typography.callout, styles.by, { color: c.text }]}>{t('testing.invited_by', { name: item.by.name })}</Text>
      </Head>
      <Text style={[Typography.callout, styles.version, { color: c.soft }]}>{versionOf(trial)}</Text>
      <View style={[styles.panel, { backgroundColor: c.tile }]}><SeesList name={item.by.name} sees={sees} /></View>
      <View style={[styles.warn, { backgroundColor: c.quiet }]}>
        <Ionicons name="alert-circle" size={20} color={c.text} />
        <Text style={[Typography.callout, styles.grow, { color: c.text }]}>{t('testing.unseen')}</Text>
      </View>
      <Asks notes={trial.notes} />
      {/* Not pinned: what they say yes to is read on the way to it. */}
      <View style={styles.ways}>
        <TableButton tone="main" label={t('testing.join')} busy={busy === 'join'} disabled={busy === 'refuse'} onPress={() => void join()} />
        <TableButton label={t(code ? 'testing.not_now' : 'testing.refuse')} busy={busy === 'refuse'} disabled={busy === 'join'} onPress={() => void refuse()} />
      </View>
    </PlainScreen>
  );
}

const TIES_MS = 760;

function Inside({ trial }: { trial: Trial }) {
  const c = useTable();
  const { item } = trial;
  const here = useInstalled(item.id)?.channel === 'beta';
  const [gone, setGone] = useState(false);
  const to = (pathname: string) => router.push({ pathname, params: { id: item.id } } as Href);
  const leave = () =>
    appAlert(t('testing.leave_title', { name: item.name }), t('testing.leave_body', { by: item.by.name }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('testing.leave'),
        style: 'destructive',
        onPress: () => void leaveTest(item.id).then(
          () => {
            showToast(t('testing.left'), 'success');
            setGone(true);
            goBack();
          },
          () => showToast(t('gallery.failed'), 'error'),
        ),
      },
    ]);
  if (gone) return <PlainScreen title={t('testing.title')}><ThreadNote how="empty" /></PlainScreen>;
  return (
    <PlainScreen
      title={t('testing.title')}
      foot={<MainButton item={item} spot={{ place: PLACE, id: item.id }} test />}
    >
      <Head trial={trial} />
      <Text style={[Typography.callout, styles.version, { color: c.soft }]}>{[item.by.name, trial.release, trial.ends ? t('testing.until', { day: dayOf(trial.ends, getLocale()) }) : ''].filter(Boolean).join(' · ')}</Text>
      <StopNote id={item.id} name={item.name} />
      <Asks notes={trial.notes} />
      <Card foot={t('testing.knows', { name: item.by.name })}>
        <ListRow icon="chatbubble-ellipses-outline" title={t('testing.comment_to', { name: item.by.name })} onPress={() => to('/testing/comment/[id]')} />
        {here ? <ListRow icon="options-outline" title={t('testing.may')} onPress={() => to('/gallery/mine/[id]')} /> : null}
        <ListRow icon="flag-outline" title={t('gallery.report')} onPress={() => to('/gallery/report/[id]')} />
        <ListRow icon="exit-outline" tone="danger" title={t('testing.leave')} onPress={leave} />
      </Card>
    </PlainScreen>
  );
}

const styles = StyleSheet.create({
  head: { gap: Spacing.sm },
  scene: { borderRadius: Radii.xxl, overflow: 'hidden', marginBottom: Spacing.xs },
  mark: { position: 'absolute', left: Spacing.md, top: Spacing.md },
  held: { marginTop: Spacing.sm },
  by: { fontWeight: '600', marginTop: Spacing.xs },
  version: { marginTop: -Spacing.lg },
  panel: { borderRadius: Radii.xl, padding: Spacing.lg, gap: Spacing.sm },
  warn: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, borderRadius: Radii.lg, padding: Spacing.md },
  grow: { flex: 1 },
  ways: { gap: Spacing.sm },
});
