import { router, useLocalSearchParams, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { DevGate } from '@/components/developer/dev-gate';
import { Findings } from '@/components/developer/findings';
import { stateOf } from '@/components/developer/made-card';
import { useVersionActs } from '@/components/developer/version-card';
import { VersionWay } from '@/components/developer/version-way';
import { Card, ListRow } from '@/components/gallery/list-row';
import { AskedNote, PlainScreen } from '@/components/gallery/plain-screen';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { dayOf, weight } from '@/data/creations/say';
import { wayOf } from '@/data/creations/steps';
import type { MyVersion } from '@/data/creations/studio-model';
import { useMade } from '@/hooks/use-studio';
import { getLocale, t } from '@/i18n';

/** One version: how far it got, what was found in it, and what can still be done with it. */
export default function VersionScreen() {
  return <DevGate><Version /></DevGate>;
}

function Version() {
  const { id, build } = useLocalSearchParams<{ id: string; build: string }>();
  const made = useMade(id);
  const v = made.value?.versions.find((x) => x.build === build);
  if (!v || !made.value) return <PlainScreen><AskedNote state={made.value ? 'missing' : made.state} again={() => void made.again()} title={t('developer.version_gone')} /></PlainScreen>;
  return <Body v={v} id={id} name={made.value.name} again={made.again} />;
}

function Body({ v, id, name, again }: { v: MyVersion; id: string; name: string; again: () => Promise<void> }) {
  const c = useTable();
  const lang = getLocale();
  const acts = useVersionActs(v, name, again);
  const state = stateOf(v);
  const main = acts.publish ?? acts.withdraw;
  return (
    <PlainScreen title={`${name} ${v.release}`.trim()} onRefresh={() => void again()} foot={main ? <TableButton tone={acts.publish ? 'main' : 'quiet'} label={main.label} busy={acts.busy} onPress={main.go} /> : undefined}>
      <View style={[styles.card, { backgroundColor: c.tile }]}>
        <Text style={[Typography.h2, { color: c.text }]}>{state}</Text>
        <VersionWay way={wayOf(v)} label={state} />
      </View>
      {v.reason ? (
        <View style={[styles.card, { backgroundColor: c.quiet }]}>
          <Text style={[Typography.caption, { color: c.soft }]}>{t('developer.reason')}</Text>
          <Text style={[Typography.body, { color: c.text }]} selectable>{v.reason}</Text>
          <Text style={[Typography.callout, { color: c.soft }]}>{t('developer.reason_next')}</Text>
          <View style={styles.way}><TableButton small label={t('developer.answer')} onPress={() => router.push({ pathname: '/developer/answer', params: { creation: id, build: v.build, name } } as Href)} /></View>
        </View>
      ) : null}
      {v.findings.length ? <Findings all={v.findings} /> : <Text style={[Typography.callout, styles.middle, { color: c.soft }]}>{t('developer.found_none')}</Text>}
      <Card>
        <ListRow title={t('developer.sent')} value={dayOf(v.sent, lang)} />
        {v.published ? <ListRow title={t('developer.out_on')} value={dayOf(v.published, lang)} /> : null}
        {v.ends ? <ListRow title={t('developer.ends')} value={dayOf(v.ends, lang)} /> : null}
        <ListRow title={t('developer.size')} value={weight(v.size, lang)} />
        {v.notes ? <ListRow title={t('developer.notes')} line={v.notes} /> : null}
      </Card>
    </PlainScreen>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radii.xxl, padding: Spacing.lg, gap: Spacing.sm },
  way: { alignSelf: 'flex-start', marginTop: Spacing.xs },
  middle: { textAlign: 'center' },
});
