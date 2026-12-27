import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DevGate } from '@/components/developer/dev-gate';
import { PlainScreen } from '@/components/gallery/plain-screen';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { ApiError } from '@/data/api/client';
import { sendNote } from '@/data/api/creators';
import { sinceOf } from '@/data/creations/say';
import type { Note } from '@/data/creations/studio-model';
import { showToast } from '@/data/toast-store';
import { useNotes } from '@/hooks/use-studio';
import { getLocale, t } from '@/i18n';

const TEXT_MOST = 1000;
const TEXT_LEAST = 10;
const WRONG: Record<string, string> = { too_many: 'developer.answer_waits', rate_limited: 'developer.answer_later' };

/** A creator says something back to the team: about one of theirs that it refused or switched off, or about the account. */
export default function AnswerScreen() {
  return <DevGate><Answer /></DevGate>;
}

function Answer() {
  const { creation, build, name } = useLocalSearchParams<{ creation?: string; build?: string; name?: string }>();
  const c = useTable();
  const notes = useNotes();
  const { again } = notes;
  useFocusEffect(useCallback(() => void again(), [again]));
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const before = (notes.value ?? []).filter((n) => !creation || n.creation === creation);
  const send = async () => {
    setBusy(true);
    try {
      await sendNote({ ...(creation ? { creation } : {}), ...(build ? { build } : {}), text: text.trim() });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      showToast(t('developer.answer_sent'), 'success', 4000);
      setText('');
      void again();
    } catch (e) {
      showToast(t(WRONG[e instanceof ApiError ? e.code : ''] ?? 'gallery.failed'), 'error', 5000);
    } finally {
      setBusy(false);
    }
  };
  const about = name ?? before.find((n) => n.name)?.name;
  return (
    <PlainScreen title={t('developer.answer')} onRefresh={() => void again()} foot={<TableButton tone="main" label={t('developer.answer_send')} disabled={text.trim().length < TEXT_LEAST} busy={busy} onPress={() => void send()} />}>
      <Text style={[Typography.body, { color: c.text }]}>{t(creation ? 'developer.answer_about' : 'developer.answer_account', { name: about ?? creation })}</Text>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={t('developer.answer_hint')}
        placeholderTextColor={c.soft}
        accessibilityLabel={t('developer.answer_hint')}
        multiline
        maxLength={TEXT_MOST}
        style={[Typography.body, styles.text, { color: c.text, backgroundColor: c.tile }]}
      />
      {before.length ? (
        <View style={styles.before}>
          <Text style={[Typography.label, { color: c.soft }]} accessibilityRole="header">{t('developer.answer_before')}</Text>
          {before.map((n) => <Said key={n.id} it={n} />)}
        </View>
      ) : null}
    </PlainScreen>
  );
}

function Said({ it }: { it: Note }) {
  const c = useTable();
  return (
    <View style={[styles.said, { backgroundColor: c.tile }]}>
      <Text style={[Typography.body, { color: c.text }]} selectable>{it.text}</Text>
      <Text style={[Typography.caption, { color: c.soft }]}>{[it.name, sinceOf(it.at, getLocale()), it.open ? t('developer.answer_waiting') : ''].filter(Boolean).join(' · ')}</Text>
      {it.answer ? (
        <View style={[styles.back, { backgroundColor: c.quiet }]}>
          <Text style={[Typography.caption, { color: c.soft }]}>{t('developer.answer_back')}</Text>
          <Text style={[Typography.body, { color: c.text }]} selectable>{it.answer}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  text: { minHeight: 150, borderRadius: Radii.xl, padding: Spacing.lg, textAlignVertical: 'top' },
  before: { gap: Spacing.md },
  said: { borderRadius: Radii.xl, padding: Spacing.lg, gap: Spacing.sm },
  back: { borderRadius: Radii.md, padding: Spacing.md, gap: 2 },
});
