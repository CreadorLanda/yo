import { useLocalSearchParams } from 'expo-router';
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
import { getMyVersion } from '@/data/api/creators';
import { dayOf, weight } from '@/data/creations/say';
import { wayOf } from '@/data/creations/steps';
import { readVersion, type MyVersion } from '@/data/creations/studio-model';
import { useAsked } from '@/hooks/use-asked';
import { useMade } from '@/hooks/use-studio';
import { getLocale, t } from '@/i18n';

/** One version: how far it got, what was found in it, and what can still be done with it. */
export default function VersionScreen() {
  return <DevGate><Version /></DevGate>;
}

function Version() {
  const { id, build } = useLocalSearchParams<{ id: string; build: string }>();
  const made = useMade(id);
  const asked = useAsked(`version ${build}`, async () => {
    const v = readVersion(await getMyVersion(build));
    if (!v) throw new Error('unreadable');
    return v;
  });
  // The page before this one knows most of it already.
  const v = asked.value ?? made.value?.versions.find((x) => x.build === build);
  const again = async () => {
    await Promise.all([asked.again(), made.again()]);
  };
  if (!v) return <PlainScreen><AskedNote state={asked.state} again={() => void again()} /></PlainScreen>;
  return <Body v={v} name={made.value?.name ?? ''} whole={!!asked.value} again={again} />;
}

function Body({ v, name, whole, again }: { v: MyVersion; name: string; whole: boolean; again: () => Promise<void> }) {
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
        </View>
      ) : null}
      {v.findings.length ? <Findings all={v.findings} /> : whole ? <Text style={[Typography.callout, styles.middle, { color: c.soft }]}>{t('developer.found_none')}</Text> : null}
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
  middle: { textAlign: 'center' },
});
