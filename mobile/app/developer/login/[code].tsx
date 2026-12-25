import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DevGate } from '@/components/developer/dev-gate';
import { PointRow, Points } from '@/components/creations/permission-row';
import { AskedNote, goBack, PlainScreen } from '@/components/gallery/plain-screen';
import { ThreadNote } from '@/components/gallery/thread-note';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Code } from '@/components/ui/code';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { answerComputer, askComputer } from '@/data/api/creators';
import { sinceOf } from '@/data/creations/say';
import { readAsking } from '@/data/creations/studio-model';
import { showToast } from '@/data/toast-store';
import { useAsked } from '@/hooks/use-asked';
import { useStanding } from '@/hooks/use-studio';
import { getLocale, t } from '@/i18n';

/**
 * A computer that wants to sign in, with the code that it shows. Which one it is
 * and what it will be able to do are said before the yes, since a code can also
 * be sent by somebody who is not in front of that computer.
 */
export default function ComputerScreen() {
  return <DevGate><Asks /></DevGate>;
}

function Asks() {
  const c = useTable();
  const { code } = useLocalSearchParams<{ code: string }>();
  const standing = useStanding();
  const asked = useAsked(`computer ${code}`, async () => {
    const it = readAsking(await askComputer(code));
    if (!it) throw new Error('unreadable');
    return it;
  });
  const [busy, setBusy] = useState<'yes' | 'no' | null>(null);
  const [done, setDone] = useState(false);

  const answer = async (allow: boolean) => {
    setBusy(allow ? 'yes' : 'no');
    try {
      await answerComputer(code, allow);
      if (!allow) {
        showToast(t('developer.computer_refused'), 'success');
        goBack();
        return;
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setDone(true);
    } catch {
      showToast(t('developer.computer_late'), 'error', 4200);
      void asked.again();
    } finally {
      setBusy(null);
    }
  };

  if (done) {
    return (
      <PlainScreen title={t('developer.computer')} foot={<TableButton tone="main" label={t('developer.computer_ok')} onPress={goBack} />}>
        <ThreadNote how="waiting" title={t('developer.computer_in', { name: asked.value?.name ?? '' })} body={t('developer.computer_in_body')} />
      </PlainScreen>
    );
  }
  if (!asked.value || !standing.value) {
    return (
      <PlainScreen title={t('developer.computer')}>
        <AskedNote state={asked.value ? standing.state : asked.state} again={() => void asked.again()} title={t('developer.computer_gone')} body={t('developer.computer_gone_body')} />
      </PlainScreen>
    );
  }
  // Only a creator has something to send from there.
  if (!standing.value.me) {
    return (
      <PlainScreen title={t('developer.computer')}>
        <ThreadNote how="empty" title={t('developer.computer_first')} body={t('developer.computer_first_body')}>
          <TableButton tone="main" label={t('developer.join')} onPress={() => router.push({ pathname: '/developer/join', params: { next: `/developer/login/${code}` } } as Href)} />
        </ThreadNote>
      </PlainScreen>
    );
  }
  return (
    <PlainScreen
      title={t('developer.computer')}
      foot={
        <>
          <TableButton tone="main" label={t('developer.computer_allow')} busy={busy === 'yes'} disabled={busy === 'no'} onPress={() => void answer(true)} />
          <TableButton label={t('developer.computer_not_me')} busy={busy === 'no'} disabled={busy === 'yes'} onPress={() => void answer(false)} />
        </>
      }
    >
      <View style={styles.who}>
        <View style={[styles.machine, { backgroundColor: c.tile }]}><Ionicons name="laptop-outline" size={54} color={c.text} /></View>
        <Text style={[Typography.h1, styles.middle, { color: c.text }]} accessibilityRole="header">{asked.value.name}</Text>
        <Text style={[Typography.callout, styles.middle, { color: c.soft }]}>{[t('developer.computer_asks'), asked.value.at ? sinceOf(asked.value.at, getLocale()) : ''].filter(Boolean).join(' · ')}</Text>
        <Code style={[styles.code, { color: c.text, backgroundColor: c.quiet }]} accessibilityLabel={code.split('').join(' ')}>{code.toUpperCase()}</Code>
        <Text style={[Typography.callout, styles.middle, { color: c.soft }]}>{t('developer.computer_same')}</Text>
      </View>
      {/* Nobody can be on this network from far away. Another one is no proof of anything, and is a reason to look again. */}
      <View style={[styles.near, { backgroundColor: c.quiet }]}>
        <Ionicons name={asked.value.near ? 'wifi' : 'alert-circle'} size={20} color={c.text} />
        <Text style={[Typography.callout, styles.grow, { color: c.text }]}>{t(asked.value.near ? 'developer.computer_near' : 'developer.computer_far')}</Text>
      </View>
      <View style={[styles.panel, { backgroundColor: c.tile }]}>
        <Points title={t('developer.computer_will')}>
          <PointRow icon="cloud-upload-outline" title={t('developer.computer_sends')} />
          <PointRow icon="stats-chart-outline" title={t('developer.computer_sees')} />
          <PointRow off icon="chatbubble-outline" title={t('developer.computer_never')} />
        </Points>
      </View>
      <Text style={[Typography.callout, styles.middle, { color: c.text }]}>{t('developer.computer_warn')}</Text>
    </PlainScreen>
  );
}

const styles = StyleSheet.create({
  who: { alignItems: 'center', gap: Spacing.sm },
  machine: { width: 104, height: 104, borderRadius: Radii.xxl, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.sm },
  middle: { textAlign: 'center' },
  code: { fontSize: 24, lineHeight: 32, letterSpacing: 2, borderRadius: Radii.md, overflow: 'hidden', paddingHorizontal: Spacing.lg, paddingVertical: Spacing.xs, marginTop: Spacing.sm },
  panel: { borderRadius: Radii.xxl, padding: Spacing.lg },
  near: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, borderRadius: Radii.lg, padding: Spacing.md },
  grow: { flex: 1 },
});
