import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Hero, heroOf } from '@/components/gallery/hero';
import { GALLERY_MOST } from '@/components/gallery/grid';
import { Rail, RailBones, SectionTitle } from '@/components/gallery/rail';
import { ThreadNote } from '@/components/gallery/thread-note';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Thread } from '@/components/web-games/thread';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { askedAge } from '@/data/creations/asking';
import { useDeclaredAge } from '@/data/creations/age-store';
import { loadHome, shownTo, useGalleryHome, useGalleryRevision } from '@/data/creations/gallery';
import { said, type Kind } from '@/data/creations/model';
import type { Line } from '@/data/web-games/model';
import { getLocale, t } from '@/i18n';

const FEATURED = 'featured';

/** The first page: what is worth seeing today, and a row of each kind. */
export function HomePage({ width, onKind }: { width: number; onKind: (kind: Kind) => void }) {
  const c = useTable();
  const { home, state } = useGalleryHome();
  const age = useDeclaredAge();
  const revision = useGalleryRevision();
  const [pulling, setPulling] = useState(false);
  const { sections, hidden } = useMemo(() => {
    const all = (home?.sections ?? []).map((s) => ({ ...s, had: s.items.length, items: shownTo(s.items, age) }));
    return { sections: all.filter((s) => s.items.length), hidden: !age && all.some((s) => s.had > s.items.length) };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the revision stands for what was blocked
  }, [home, age, revision]);
  const refresh = () => {
    setPulling(true);
    void loadHome({ now: true }).finally(() => setPulling(false));
  };
  const inner = Math.min(width, GALLERY_MOST);

  if (!sections.length && state === 'loading') return <HomeBones width={inner} />;
  return (
    <ScrollView
      contentContainerStyle={[styles.page, { maxWidth: GALLERY_MOST }]}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={pulling} onRefresh={refresh} tintColor={c.soft} colors={[c.main]} />}
    >
      {hidden ? <AgeStrip /> : null}
      {sections.map((s) => (
        <View key={s.id} style={styles.section}>
          {s.id === FEATURED ? (
            <Hero items={s.items} place={s.id} width={inner} />
          ) : (
            <>
              <SectionTitle title={said(s.title, getLocale())} onAll={s.kind ? () => onKind(s.kind!) : undefined} />
              <Rail items={s.items} place={s.id} width={inner} />
            </>
          )}
        </View>
      ))}
      {!sections.length ? (
        state === 'away' ? (
          <ThreadNote how="broken" title={t('gallery.away_title')} body={t('gallery.away_body')}>
            <TableButton label={t('gallery.again')} tone="main" busy={pulling} onPress={refresh} />
          </ThreadNote>
        ) : (
          <ThreadNote how="empty" title={t('gallery.none_title')} body={t('gallery.none_body')} />
        )
      ) : (
        <MakeYours />
      )}
    </ScrollView>
  );
}

/** Nobody said an age, so what is not for everybody is not here. */
export function AgeStrip() {
  const c = useTable();
  return (
    <View style={[styles.strip, { backgroundColor: c.tile }]}>
      <Text style={[Typography.callout, styles.stripWords, { color: c.text }]}>{t('gallery.age_strip')}</Text>
      <TableButton small label={t('gallery.age_say')} onPress={() => void askedAge()} />
    </View>
  );
}

const LOOP: Line = [[40, 780], [180, 640], [300, 380], [420, 240], [520, 330], [480, 520], [360, 520], [380, 300], [560, 200], [760, 300], [960, 160]];

/** Whoever looks may also be somebody who makes: the way in, once, where the gallery ends. */
function MakeYours() {
  const c = useTable();
  return (
    <Pressable onPress={() => router.push('/developer' as Href)} style={({ pressed }) => [styles.make, { backgroundColor: c.tile }, pressed && styles.pressed]} accessibilityRole="button">
      <View style={styles.makeThread}><Thread line={LOOP} w={118} h={74} /></View>
      <View style={styles.makeWords}>
        <Text style={[Typography.h3, { color: c.text }]}>{t('gallery.make_title')}</Text>
        <Text style={[Typography.callout, { color: c.soft }]}>{t('gallery.make_body')}</Text>
      </View>
    </Pressable>
  );
}

const WAIT: Line = [[80, 640], [240, 520], [400, 600], [560, 470], [720, 560], [900, 430]];

function HomeBones({ width }: { width: number }) {
  const c = useTable();
  const { height } = useWindowDimensions();
  const { w, picture } = heroOf(width, height, false);
  return (
    <View style={[styles.page, { maxWidth: GALLERY_MOST }]} accessibilityLabel={t('gallery.loading')} accessibilityRole="progressbar">
      <View style={[styles.bones, { gap: 12 }]}>
        <View style={[styles.boneCard, { width: w, height: picture + 132, backgroundColor: c.tile }]}>
          <View style={[styles.boneCard, { width: w, height: picture, backgroundColor: c.quiet }]}>
            <Thread line={WAIT} w={w} h={picture} runs />
          </View>
        </View>
        <View style={[styles.boneCard, { width: w, height: picture + 132, backgroundColor: c.tile }]} />
      </View>
      <View style={{ gap: Spacing.md }}>
        <View style={[styles.boneTitle, { backgroundColor: c.quiet }]} />
        <RailBones width={width} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { width: '100%', alignSelf: 'center', paddingTop: Spacing.sm, paddingBottom: Spacing.xxxl, gap: Spacing.xl + 4 },
  section: { gap: Spacing.md },
  strip: { marginHorizontal: Spacing.lg, borderRadius: Radii.xl, paddingVertical: Spacing.md, paddingHorizontal: Spacing.lg, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: Spacing.md },
  stripWords: { flexGrow: 1, flexShrink: 1, flexBasis: 180 },
  make: { marginHorizontal: Spacing.lg, borderRadius: Radii.xxl, padding: Spacing.lg, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.lg },
  makeThread: { width: 118, height: 74 },
  makeWords: { flexGrow: 1, flexShrink: 1, flexBasis: 170, gap: 4 },
  pressed: { opacity: 0.8 },
  bones: { flexDirection: 'row', paddingHorizontal: Spacing.lg, overflow: 'hidden' },
  boneCard: { borderRadius: Radii.xxl, overflow: 'hidden' },
  boneTitle: { width: 170, height: 18, borderRadius: Radii.sm, marginHorizontal: Spacing.lg },
});
