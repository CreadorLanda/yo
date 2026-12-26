import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { TestMark } from '@/components/creations/test-mark';
import { CreationIcon } from '@/components/gallery/creation-icon';
import { Card, ListRow } from '@/components/gallery/list-row';
import { MainPill } from '@/components/gallery/main-button';
import { AskedNote, PlainScreen } from '@/components/gallery/plain-screen';
import { Scene } from '@/components/gallery/scene';
import { ThreadNote } from '@/components/gallery/thread-note';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { HeldOut } from '@/components/testing/held-out';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useDeclaredAge } from '@/data/creations/age-store';
import { shownTo } from '@/data/creations/gallery';
import { useStop } from '@/data/creations/running';
import { dayOf } from '@/data/creations/say';
import type { Trial } from '@/data/creations/testing-model';
import { useTrials } from '@/hooks/use-testing';
import { getLocale, t } from '@/i18n';

const open = (id: string) => router.push({ pathname: '/testing/[id]', params: { id } } as Href);

/** What this person was asked to test, and what they test. None of it was looked at by the team, and all of it says so. */
export default function TestingScreen() {
  const all = useTrials();
  const { again } = all;
  // An invitation that was answered on its own page is no longer one here.
  useFocusEffect(useCallback(() => void again(), [again]));
  const [pulled, setPulled] = useState(false);
  const pull = async () => {
    setPulled(true);
    await again();
    setPulled(false);
  };
  const age = useDeclaredAge();
  // One that is for older people is left out, as it is everywhere else.
  const mine = (all.value ?? []).filter((trial) => shownTo([trial.item], age).length > 0);
  const invited = mine.filter((trial) => trial.state === 'invited');
  const inside = mine.filter((trial) => trial.state === 'in');
  const off = all.why === 'testing_off';
  return (
    <PlainScreen title={t('testing.title')} onRefresh={() => void pull()} refreshing={pulled}>
      {!all.value ? <AskedNote state={all.state} again={() => void again()} title={t(off ? 'testing.off_title' : 'gallery.away_title')} body={t(off ? 'testing.off_body' : 'gallery.away_body')} /> : null}
      {all.value && !mine.length ? <ThreadNote how="empty" title={t('testing.empty_title')} body={t('testing.empty_body')} /> : null}
      {invited.map((trial) => <InvitationCard key={trial.item.id} trial={trial} />)}
      {inside.length ? <Card title={invited.length ? t('testing.mine') : undefined}>{inside.map((trial) => <InsideRow key={trial.item.id} trial={trial} />)}</Card> : null}
    </PlainScreen>
  );
}

const ACROSS = 640;

/** An invitation that waits for an answer: what it is, and whose thread is held out. */
function InvitationCard({ trial }: { trial: Trial }) {
  const c = useTable();
  const { item } = trial;
  const w = Math.min(useWindowDimensions().width, ACROSS) - Spacing.lg * 2;
  return (
    <View style={[styles.card, { backgroundColor: c.tile }]}>
      <Pressable onPress={() => open(item.id)} accessibilityRole="button" accessibilityLabel={`${t('testing.invited_line', { name: item.by.name })}: ${item.name}`} style={({ pressed }) => pressed && styles.pressed}>
        <View><Scene item={item} w={w} h={Math.round(w * 0.52)} /><View style={styles.mark}><TestMark over /></View></View>
        <View style={styles.words}>
          <HeldOut by={item.by} tied={false} />
          <Text style={[Typography.callout, { color: c.soft }]}>{t('testing.invited_line', { name: item.by.name })}</Text>
          <Text style={[Typography.h1, { color: c.text }]} numberOfLines={2}>{item.name}</Text>
        </View>
      </Pressable>
      <View style={styles.foot}><TableButton tone="main" label={t('testing.see')} onPress={() => open(item.id)} /></View>
    </View>
  );
}

function InsideRow({ trial }: { trial: Trial }) {
  const { item } = trial;
  const stop = useStop(item.id);
  const line = stop ? t(`creations.state_${stop.why}`) : [trial.release, trial.ends ? t('testing.until', { day: dayOf(trial.ends, getLocale()) }) : ''].filter(Boolean).join(' · ');
  return (
    <ListRow lead={<CreationIcon uri={item.icon} name={item.name} size={46} />} title={item.name} line={line} strong={!!stop} onPress={() => open(item.id)}>
      <MainPill item={item} spot={{ place: 'tests', id: item.id }} test />
    </ListRow>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radii.xxl, overflow: 'hidden' },
  mark: { position: 'absolute', left: Spacing.md, top: Spacing.md },
  words: { padding: Spacing.lg, paddingBottom: Spacing.sm, gap: Spacing.xs },
  foot: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.lg },
  pressed: { opacity: 0.8 },
});
