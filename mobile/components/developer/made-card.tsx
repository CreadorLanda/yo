import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { VersionWay } from '@/components/developer/version-way';
import { CreationIcon } from '@/components/gallery/creation-icon';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { dayOf } from '@/data/creations/say';
import { wayOf } from '@/data/creations/steps';
import type { Mine, MyVersion } from '@/data/creations/studio-model';
import { getLocale, t } from '@/i18n';

/** Where a version is, in words. */
export function stateOf(v: MyVersion): string {
  if (v.state === 'testing') return t('developer.state_testing', { day: dayOf(v.ends, getLocale()) });
  return t(`developer.state_${v.state}`);
}

/** One thing somebody made, and how far its last version has got. */
export function MadeCard({ it }: { it: Mine }) {
  const c = useTable();
  const { last } = it;
  const state = it.off ? t('developer.state_off') : last ? stateOf(last) : t('developer.state_none');
  // What asks for something of the person is in full ink.
  const theirs = !!it.off || last?.state === 'approved' || last?.state === 'refused' || last?.state === 'off';
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/developer/made/[id]', params: { id: it.id } } as Href)}
      style={({ pressed }) => [styles.card, { backgroundColor: c.tile }, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${it.name}. ${last ? t('gallery.release', { release: last.release }) : ''}. ${state}`}
    >
      <View style={styles.head}>
        <CreationIcon uri={it.item?.icon} name={it.name} size={50} />
        <View style={styles.names}>
          <Text style={[Typography.h3, { color: c.text }]} numberOfLines={1}>{it.name}</Text>
          <Text style={[Typography.caption, theirs && styles.strong, { color: theirs ? c.text : c.soft }]} numberOfLines={2}>{last ? `${last.release} · ${state}` : state}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={c.soft} />
      </View>
      {last ? <VersionWay way={wayOf(last)} label={state} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radii.xxl, padding: Spacing.lg, gap: Spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  names: { flex: 1, gap: 1 },
  strong: { fontWeight: '600' },
  pressed: { opacity: 0.8 },
});
