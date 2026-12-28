import { useFocusEffect } from '@react-navigation/native';
import { router, type Href } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { DevGate } from '@/components/developer/dev-gate';
import { MadeCard } from '@/components/developer/made-card';
import { ScanFrame } from '@/components/developer/scan-frame';
import { Card, ListRow } from '@/components/gallery/list-row';
import { AskedNote, PlainScreen } from '@/components/gallery/plain-screen';
import { BarButton } from '@/components/gallery/top-bar';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Code } from '@/components/ui/code';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { openInApp } from '@/data/browser';
import { sinceOf } from '@/data/creations/say';
import type { Session } from '@/data/creations/studio-model';
import { useComputers, useMineList, useSessions, useStaff, useStanding } from '@/hooks/use-studio';
import { useStableCallback } from '@/hooks/use-stable-callback';
import { getLocale, t } from '@/i18n';

/** Where it is told how to make something, from the first command on. */
const portal = () => `https://docs.zwosocial.com/${getLocale().startsWith('pt') ? 'pt/' : ''}`;

/** Developer mode (#754): what this person makes for Zwo, from the phone. */
export default function DeveloperScreen() {
  return <DevGate><Home /></DevGate>;
}

function Home() {
  const standing = useStanding();
  const me = standing.value?.me ?? null;
  const mine = useMineList(!!me);
  const sessions = useSessions(!!me);
  const computers = useComputers(!!me);
  // Whether a creator is of the team is said with who they are. Somebody who is not a creator is asked about.
  const staff = useStaff(!!standing.value && (!me || !!me.team));
  const [pulling, setPulling] = useState(false);
  const all = useStableCallback(async () => {
    await standing.again();
    if (me) await Promise.all([mine.again(), sessions.again(), computers.again()]);
  });
  // Back from the page of one of them, or from the computer, something may have changed.
  useFocusEffect(useCallback(() => void all(), [all]));
  const refresh = () => {
    setPulling(true);
    void all().finally(() => setPulling(false));
  };
  const scan = () => router.push('/developer/scan' as Href);
  return (
    <PlainScreen title={t('developer.title')} onRefresh={refresh} refreshing={pulling} right={<BarButton icon="scan-outline" label={t('developer.scan')} onPress={scan} />}>
      {!standing.value ? (
        <AskedNote state={standing.state} again={refresh} title={t('developer.none_title')} body={t('developer.none_body')} />
      ) : !me ? (
        <Join open={standing.value.open} />
      ) : (
        <>
          {me.closed ? <Note title={t('developer.closed_title')} body={[me.closed.reason, t('developer.closed_body')].filter(Boolean).join('\n\n')}><TableButton small label={t('developer.answer')} onPress={() => router.push('/developer/answer' as Href)} /></Note> : null}
          <FromComputer onScan={scan} />
          {sessions.value?.length ? <Card title={t('developer.sessions')}>{sessions.value.map((s) => <SessionRow key={s.session} it={s} />)}</Card> : null}
          <View style={styles.section}>
            {mine.value?.length ? <Heading words={t('developer.made')} /> : null}
            {mine.value?.map((it) => <MadeCard key={it.id} it={it} />)}
            {mine.value && !mine.value.length ? <Begin /> : null}
            {!mine.value ? <AskedNote state={mine.state} again={refresh} /> : null}
          </View>
        </>
      )}
      <Card>
        {me ? <ListRow icon="laptop-outline" title={t('developer.computers')} value={computers.value ? String(computers.value.length) : undefined} onPress={() => router.push('/developer/computers' as Href)} /> : null}
        {me ? <ListRow icon="person-circle-outline" title={t('developer.my_page')} value={`@${me.handle}`} onPress={() => router.push('/developer/me' as Href)} /> : null}
        <ListRow icon="flask-outline" title={t('testing.title')} onPress={() => router.push('/testing' as Href)} />
        <ListRow icon="book-outline" title={t('developer.learn')} onPress={() => void openInApp(portal()).catch(() => {})} />
      </Card>
      {staff ? (
        <Card title={t('review.team')}>
          <ListRow icon="eye-outline" title={t('review.title')} onPress={() => router.push('/developer/review' as Href)} />
          <ListRow icon="flag-outline" title={t('review.reports')} onPress={() => router.push('/developer/review/reports' as Href)} />
          <ListRow icon="chatbubbles-outline" title={t('review.answers')} onPress={() => router.push('/developer/review/answers' as Href)} />
          <ListRow icon="people-outline" title={t('review.creators')} onPress={() => router.push('/developer/review/creators' as Href)} />
        </Card>
      ) : null}
    </PlainScreen>
  );
}

function Heading({ words }: { words: string }) {
  const c = useTable();
  return <Text style={[Typography.h2, { color: c.text }]} accessibilityRole="header">{words}</Text>;
}

function Note({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  const c = useTable();
  return (
    <View style={[styles.note, { backgroundColor: c.quiet }]}>
      <Text style={[Typography.bodyStrong, { color: c.text }]}>{title}</Text>
      <Text style={[Typography.callout, { color: c.soft }]}>{body}</Text>
      {children ? <View style={styles.way}>{children}</View> : null}
    </View>
  );
}

/** The one thing that is done here every day: seeing on the phone what is on the computer. */
function FromComputer({ onScan }: { onScan: () => void }) {
  const c = useTable();
  return (
    <View style={[styles.computer, { backgroundColor: c.tile }]}>
      <View style={styles.computerRow}>
        <ScanFrame size={84} color={c.text} />
        <View style={styles.words}>
          <Text style={[Typography.h2, { color: c.text }]}>{t('developer.open_title')}</Text>
          <Text style={[Typography.callout, { color: c.soft }]}>{t('developer.open_body')}</Text>
        </View>
      </View>
      <TableButton tone="main" label={t('developer.scan')} onPress={onScan} />
    </View>
  );
}

function SessionRow({ it }: { it: Session }) {
  return (
    <ListRow
      icon="radio-outline"
      title={it.name || t(`gallery.kind_${it.kind}`)}
      line={[t(`gallery.kind_${it.kind}`), it.turn ? t(it.turn === 1 ? 'developer.session_turn_one' : 'developer.session_turn', { turn: it.turn }) : t('developer.session_empty'), it.opened ? sinceOf(it.opened, getLocale()) : ''].filter(Boolean).join(' · ')}
      onPress={() => router.push({ pathname: '/developer/preview/[session]', params: { session: it.session } } as Href)}
    />
  );
}

/** Somebody who made nothing yet: the three things to write, and what comes of each. */
function Begin() {
  const c = useTable();
  return (
    <View style={[styles.begin, { backgroundColor: c.tile }]}>
      <Text style={[Typography.h2, { color: c.text }]}>{t('developer.begin_title')}</Text>
      {(['new', 'dev', 'submit'] as const).map((step) => (
        <View key={step} style={styles.step}>
          <View style={[styles.code, { backgroundColor: c.quiet }]}><Code style={[Typography.callout, { color: c.text }]}>{step === 'new' ? 'npx zwo new' : `zwo ${step}`}</Code></View>
          <Text style={[Typography.callout, { color: c.soft }]}>{t(`developer.begin_${step}`)}</Text>
        </View>
      ))}
    </View>
  );
}

/** Not a creator yet. */
function Join({ open }: { open: boolean }) {
  const c = useTable();
  return (
    <View style={[styles.computer, { backgroundColor: c.tile }]}>
      <View style={styles.computerRow}>
        <ScanFrame size={84} color={c.text} />
        <View style={styles.words}>
          <Text style={[Typography.h2, { color: c.text }]}>{t(open ? 'developer.join_title' : 'developer.invited_title')}</Text>
          <Text style={[Typography.callout, { color: c.soft }]}>{t(open ? 'developer.join_body' : 'developer.invited_body')}</Text>
        </View>
      </View>
      {open ? <TableButton tone="main" label={t('developer.join')} onPress={() => router.push('/developer/join' as Href)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.md },
  note: { borderRadius: Radii.xl, padding: Spacing.lg, gap: 4 },
  way: { alignSelf: 'flex-start', marginTop: Spacing.sm },
  computer: { borderRadius: Radii.xxl, padding: Spacing.lg, gap: Spacing.lg },
  computerRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.lg },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 170, gap: 4 },
  begin: { borderRadius: Radii.xxl, padding: Spacing.lg, gap: Spacing.lg },
  step: { gap: Spacing.xs, alignItems: 'flex-start' },
  code: { borderRadius: Radii.md, paddingHorizontal: Spacing.md, paddingVertical: 6 },
});
