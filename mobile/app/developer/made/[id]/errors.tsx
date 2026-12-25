import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { DevGate } from '@/components/developer/dev-gate';
import { AskedNote, PlainScreen } from '@/components/gallery/plain-screen';
import { ThreadNote } from '@/components/gallery/thread-note';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Code } from '@/components/ui/code';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { listErrors } from '@/data/api/creators';
import { placeOf, stackOf } from '@/data/creations/console';
import { sinceOf } from '@/data/creations/say';
import { readErrors, type Broken } from '@/data/creations/studio-model';
import { showToast } from '@/data/toast-store';
import { useAsked } from '@/hooks/use-asked';
import { getLocale, t } from '@/i18n';

/** What broke with the people who test it, each thing once, with how often and on which phones. */
export default function ErrorsScreen() {
  return <DevGate><Errors /></DevGate>;
}

function Errors() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const asked = useAsked(`errors ${id}`, async () => readErrors(await listErrors(id)));
  return (
    <PlainScreen title={t('developer.errors')} onRefresh={() => void asked.again()}>
      {!asked.value ? <AskedNote state={asked.state} again={() => void asked.again()} /> : !asked.value.length ? (
        <ThreadNote how="empty" title={t('developer.errors_none')} body={t('developer.errors_none_body')} />
      ) : (
        asked.value.map((it) => <One key={it.id} it={it} />)
      )}
    </PlainScreen>
  );
}

function One({ it }: { it: Broken }) {
  const c = useTable();
  const [open, setOpen] = useState(false);
  const place = placeOf(it.stack);
  const stack = it.stack ? stackOf(it.stack) : '';
  const copy = async () => {
    await Clipboard.setStringAsync(`${it.message}\n${stack}\n${it.devices.join(', ')} · ${it.release}`);
    showToast(t('developer.copied'), 'success');
  };
  return (
    <View style={[styles.card, { backgroundColor: c.tile }]}>
      <Pressable onPress={() => setOpen(!open)} style={({ pressed }) => [styles.head, pressed && styles.pressed]} accessibilityRole="button" aria-expanded={open}>
        <Code style={[Typography.callout, { color: c.text }]} numberOfLines={open ? undefined : 3}>{it.message}</Code>
        {place ? <Code style={[Typography.caption, { color: c.soft }]} numberOfLines={1}>{place}</Code> : null}
        <Text style={[Typography.caption, { color: c.soft }]}>
          {[t(it.count === 1 ? 'developer.times_one' : 'developer.times', { count: it.count }), it.people ? t(it.people === 1 ? 'developer.with_one' : 'developer.with', { count: it.people }) : '', it.release, sinceOf(it.last, getLocale())].filter(Boolean).join(' · ')}
        </Text>
      </Pressable>
      {open ? (
        <>
          {stack ? <Code style={[Typography.caption, styles.stack, { color: c.text, backgroundColor: c.quiet }]} selectable>{stack}</Code> : null}
          {it.devices.length ? <Text style={[Typography.callout, { color: c.soft }]}>{it.devices.join(', ')}</Text> : null}
          <View style={styles.way}><TableButton small icon="copy-outline" label={t('developer.copy')} onPress={() => void copy()} /></View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radii.xl, padding: Spacing.lg, gap: Spacing.md },
  head: { gap: Spacing.xs },
  stack: { borderRadius: Radii.md, padding: Spacing.md, overflow: 'hidden' },
  way: { alignSelf: 'flex-start' },
  pressed: { opacity: 0.7 },
});
