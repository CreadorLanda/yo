import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { PermissionRow, permissionWords, Toggle } from '@/components/creations/permission-row';
import { TestMark } from '@/components/creations/test-mark';
import { Findings } from '@/components/developer/findings';
import { CreationIcon } from '@/components/gallery/creation-icon';
import { Card, ListRow } from '@/components/gallery/list-row';
import { AskedNote, goBack, PlainScreen } from '@/components/gallery/plain-screen';
import { Scene } from '@/components/gallery/scene';
import { overWords } from '@/components/gallery/scene-shape';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { StaffGate } from '@/components/review/staff-gate';
import { WordsSheet } from '@/components/review/words-sheet';
import { Code } from '@/components/ui/code';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { ApiError } from '@/data/api/client';
import { decide, setFeatured, switchOff, switchOn } from '@/data/api/staff';
import { loadHome, useGalleryHome } from '@/data/creations/gallery';
import { allChecked, CHECKS, NOTHING_CHECKED, waysOf, type Checklist, type FieldChange, type Review } from '@/data/creations/review-model';
import { dayOf, sinceOf, weight } from '@/data/creations/say';
import { showToast } from '@/data/toast-store';
import { useReview } from '@/hooks/use-review';
import { getLocale, t } from '@/i18n';

/** Everything there is to look at in one version, and the answer to it. */
export default function ReviewScreen() {
  return <StaffGate>{(decides) => <Page decides={decides} />}</StaffGate>;
}

function Page({ decides }: { decides: boolean }) {
  const { build } = useLocalSearchParams<{ build: string }>();
  const asked = useReview(build);
  if (!asked.value) return <PlainScreen title={t('review.title')}><AskedNote state={asked.state} again={() => void asked.again()} title={t('review.gone')} /></PlainScreen>;
  return <Looks key={build} it={asked.value} decides={decides} onChanged={() => void asked.again()} />;
}

/** What the server says when it does not do it, in words. */
function sayWrong(e: unknown): void {
  const word = e instanceof ApiError ? e.code : '';
  showToast(t(word === 'forbidden' ? 'review.not_yours' : word === 'wrong_state' ? 'review.late' : 'gallery.failed'), 'error', 4200);
}

function Looks({ it, decides, onChanged }: { it: Review; decides: boolean; onChanged: () => void }) {
  const { item, version, by, previous, creation } = it;
  const [checked, setChecked] = useState<Checklist>(NOTHING_CHECKED);
  const [busy, setBusy] = useState(false);
  const [refusing, setRefusing] = useState(false);
  const ways = waysOf(version);
  // One that is out by the checks alone is looked at afterwards, with the same questions.
  const sample = ways.out && !version.decided;
  const answers = decides && (ways.decides || sample);

  const answer = async (approve: boolean, reason: string): Promise<boolean> => {
    try {
      await decide(version.build, { approve, reason, checklist: checked });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      showToast(t(approve ? 'review.approved' : 'review.refused', { name: item.name }), 'success');
      goBack();
      return true;
    } catch (e) {
      sayWrong(e);
      onChanged();
      return false;
    }
  };
  const approve = async () => {
    setBusy(true);
    await answer(true, '');
    setBusy(false);
  };

  return (
    <PlainScreen
      title={t('review.title')}
      foot={answers ? (
        <View style={styles.answers}>
          <View style={styles.grow}><TableButton label={t(sample ? 'review.refuse_sample' : 'review.refuse')} disabled={busy} onPress={() => setRefusing(true)} /></View>
          <View style={styles.grow}><TableButton tone="main" label={t(sample ? 'review.approve_sample' : 'review.approve')} busy={busy} disabled={!allChecked(checked)} onPress={() => void approve()} /></View>
        </View>
      ) : undefined}
    >
      <Head it={it} />
      {creation ? (
        <View style={styles.run}>
          <TableButton tone="main" icon="play" label={t('review.open')} onPress={() => router.push({ pathname: '/developer/review/run/[build]', params: { build: version.build } } as Href)} />
          <Soft>{t('review.open_hint')}</Soft>
        </View>
      ) : <Note icon="alert-circle">{t('review.no_files')}</Note>}
      {it.reports ? <Note icon="flag">{it.reports === 1 ? t('review.told_one') : t('review.told', { count: it.reports })}</Note> : null}
      {version.notes ? <Panel title={t('review.notes')}><Words>{version.notes}</Words></Panel> : null}
      {previous ? <Changed it={it} since={previous.release} /> : <Panel title={t('review.new')}><Soft>{t('review.new_body')}</Soft></Panel>}
      <Panel title={t('review.asks')}>
        {it.asks.length ? it.asks.map((p) => <PermissionRow key={p} permission={p} hosts={it.hosts} />) : <Soft>{t('review.asks_none')}</Soft>}
      </Panel>
      {previous ? null : <Fields all={it.changes.fields} />}
      {it.findings.length ? <Findings all={it.findings} /> : null}
      {answers ? <Checks value={checked} onChange={setChecked} /> : null}
      {!decides && (ways.decides || sample) ? <Note icon="eye">{t('review.only_admins')}</Note> : null}
      {decides && (ways.out || ways.off) ? <InGallery it={it} onChanged={onChanged} /> : null}
      <Soft>{[`@${by.handle}`, version.build.slice(0, 8), version.sent ? dayOf(version.sent, getLocale()) : ''].filter(Boolean).join(' · ')}</Soft>
      <WordsSheet
        visible={refusing}
        danger
        title={t(sample ? 'review.refuse_sample' : 'review.refuse')}
        note={t('review.refuse_body')}
        hint={t('review.refuse_hint')}
        action={t(sample ? 'review.refuse_sample' : 'review.refuse')}
        onClose={() => setRefusing(false)}
        onDone={(reason) => answer(false, reason)}
      />
    </PlainScreen>
  );
}

function Head({ it: { item, version, by, creation } }: { it: Review }) {
  const c = useTable();
  const lang = getLocale();
  const warned = by.strikes === 1 ? t('review.strike') : by.strikes ? t('review.strikes', { count: by.strikes }) : '';
  const glass = useWindowDimensions();
  const w = Math.min(glass.width, 640) - Spacing.lg * 2;
  return (
    <View style={styles.top}>
      {creation ? <View style={styles.scene}><Scene item={creation} w={w} h={overWords(w, glass)} /><View style={styles.mark}><TestMark over /></View></View> : null}
      <View style={styles.head}>
        <CreationIcon uri={creation?.icon} name={item.name} size={76} />
        <View style={styles.names}>
          <Text style={[Typography.h1, { color: c.text }]} accessibilityRole="header">{item.name}</Text>
          <Text style={[Typography.callout, { color: c.soft }]}>{t('review.of', { kind: t(`gallery.kind_${item.kind}`), name: by.name })}</Text>
          <Text style={[Typography.caption, { color: c.soft }]}>{[version.release, weight(version.size, lang), creation ? `${creation.age}+` : '', version.sent ? sinceOf(version.sent, lang) : ''].filter(Boolean).join(' · ')}</Text>
          {warned ? <Text style={[Typography.caption, styles.strong, { color: c.text }]}>{warned}</Text> : null}
        </View>
      </View>
      {creation?.screens.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.screens}>
          {creation.screens.map((uri) => <Image key={uri} source={uri} style={[styles.screen, { backgroundColor: c.quiet }]} contentFit="cover" transition={160} accessible={false} />)}
        </ScrollView>
      ) : null}
    </View>
  );
}

/** What is not as it was in the last one that people had. */
function Changed({ it: { changes }, since }: { it: Review; since: string }) {
  const { files, permissions, hosts, fields } = changes;
  const same = !permissions.added.length && !permissions.removed.length && !hosts.added.length && !hosts.removed.length && !fields.length;
  const parts = ([['added', files.added], ['changed', files.changed], ['removed', files.removed]] as const).flatMap(([how, all]) => (all.length ? [t(`review.files_${how}${all.length === 1 ? '_one' : ''}`, { count: all.length })] : []));
  const [open, setOpen] = useState(false);
  const c = useTable();
  return (
    <>
      <Panel title={t('review.changed', { release: since })}>
        {permissions.added.length ? <Row icon="add-circle" label={t('review.asks_more')} words={permissions.added.map(permissionWords).join(', ')} strong /> : null}
        {hosts.added.length ? <Row icon="add-circle" label={t('review.hosts_more')} words={hosts.added.join(', ')} strong /> : null}
        {permissions.removed.length ? <Row icon="remove-circle-outline" label={t('review.asks_less')} words={permissions.removed.map(permissionWords).join(', ')} /> : null}
        {hosts.removed.length ? <Row icon="remove-circle-outline" label={t('review.hosts_less')} words={hosts.removed.join(', ')} /> : null}
        {same ? <Soft>{t('review.changed_none')}</Soft> : null}
        <Pressable onPress={() => setOpen(!open)} disabled={!parts.length} style={styles.files} accessibilityRole="button" aria-expanded={open}>
          <Text style={[Typography.callout, styles.grow, { color: c.text }]}>{parts.length ? t('review.files_which', { which: parts.join(', ') }) : t('review.files_same')}</Text>
          {parts.length ? <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={c.soft} /> : null}
        </Pressable>
        {open ? (
          <Code style={[Typography.caption, { color: c.soft }]} selectable>
            {[...files.added.map((p) => `+ ${p}`), ...files.changed.map((p) => `~ ${p}`), ...files.removed.map((p) => `- ${p}`)].slice(0, FILES_SHOWN).join('\n')}
          </Code>
        ) : null}
      </Panel>
      <Fields all={fields} />
    </>
  );
}
const FILES_SHOWN = 300;

/** What people read of it, as it was and as it is. */
function Fields({ all }: { all: readonly FieldChange[] }) {
  const c = useTable();
  if (!all.length) return null;
  const nameOf = (field: string) => {
    const key = `review.field_${field.replace(/\./g, '_')}`;
    const words = t(key);
    return words === key ? field : words;
  };
  return (
    <View style={[styles.panel, { backgroundColor: c.tile }]}>
      {all.map(({ field, before, after }) => (
        <View key={field} style={styles.field}>
          <Text style={[Typography.label, { color: c.soft }]}>{nameOf(field)}</Text>
          <Text style={[Typography.body, { color: after ? c.text : c.soft }]}>{after || t('review.nothing_there')}</Text>
          {before ? <Text style={[Typography.callout, styles.was, { color: c.soft }]}>{before}</Text> : null}
        </View>
      ))}
    </View>
  );
}

function Checks({ value, onChange }: { value: Checklist; onChange: (change: (was: Checklist) => Checklist) => void }) {
  const c = useTable();
  return (
    <Panel title={t('review.look')}>
      {CHECKS.map((check) => (
        <Pressable
          key={check}
          onPress={() => {
            void Haptics.selectionAsync().catch(() => {});
            onChange((was) => ({ ...was, [check]: !was[check] }));
          }}
          style={({ pressed }) => [styles.check, pressed && styles.pressed]}
          accessibilityRole="checkbox"
          aria-checked={value[check]}
        >
          <Ionicons name={value[check] ? 'checkmark-circle' : 'ellipse-outline'} size={25} color={value[check] ? c.band : c.soft} />
          <Text style={[Typography.body, styles.grow, { color: c.text }]}>{t(`review.check_${check}`)}</Text>
        </Pressable>
      ))}
    </Panel>
  );
}

/** What the team can do with something that people have. */
function InGallery({ it, onChanged }: { it: Review; onChanged: () => void }) {
  const { item, version } = it;
  const { home } = useGalleryHome();
  const listed = home?.sections.some((s) => s.id === 'featured' && s.items.some((x) => x.id === item.id)) ?? false;
  const [featured, setHere] = useState<boolean | null>(null);
  const [off, setOff] = useState(false);
  const [whole, setWhole] = useState(true);
  const feature = async (on: boolean) => {
    setHere(on);
    try {
      await setFeatured(item.id, on);
      void loadHome({ now: true });
    } catch (e) {
      setHere(!on);
      sayWrong(e);
    }
  };
  const back = async () => {
    try {
      // Whichever way it was switched off: the version, or all of it.
      await switchOn(item.id, {}).catch(() => switchOn(item.id, { build: version.build }));
      showToast(t('review.on_done', { name: item.name }), 'success');
      onChanged();
    } catch (e) {
      sayWrong(e);
    }
  };
  if (version.state === 'off') return <Card title={t('review.in_gallery')} foot={version.reason}><ListRow icon="power" title={t('review.on')} onPress={() => void back()} /></Card>;
  return (
    <>
      <Card title={t('review.in_gallery')}>
        <ListRow icon="star-outline" title={t('review.feature')} line={t('review.feature_hint')}><Toggle on={featured ?? listed} onChange={(on) => void feature(on)} label={t('review.feature')} /></ListRow>
        <ListRow icon="power" tone="danger" title={t('review.off')} onPress={() => setOff(true)} />
      </Card>
      <WordsSheet
        visible={off}
        danger
        title={t('review.off_title', { name: item.name })}
        note={t('review.off_body')}
        hint={t('review.off_hint')}
        action={t('review.off')}
        onClose={() => setOff(false)}
        onDone={async (reason) => {
          try {
            await switchOff(item.id, { reason, ...(whole ? {} : { build: version.build }) });
            showToast(t('review.off_done', { name: item.name }), 'success');
            onChanged();
            return true;
          } catch (e) {
            sayWrong(e);
            return false;
          }
        }}
      >
        <Card>
          {[true, false].map((all) => (
            <ListRow key={String(all)} title={all ? t('review.off_all') : t('review.off_this', { release: version.release })} onPress={() => setWhole(all)}>
              <Chosen on={whole === all} />
            </ListRow>
          ))}
        </Card>
      </WordsSheet>
    </>
  );
}

function Chosen({ on }: { on: boolean }) {
  const c = useTable();
  return <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={23} color={on ? c.band : c.soft} />;
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  const c = useTable();
  return (
    <View style={[styles.panel, { backgroundColor: c.tile }]}>
      <Text style={[Typography.h3, { color: c.text }]} accessibilityRole="header">{title}</Text>
      {children}
    </View>
  );
}

function Row({ icon, label, words, strong }: { icon: keyof typeof Ionicons.glyphMap; label: string; words: string; strong?: boolean }) {
  const c = useTable();
  return (
    <View style={styles.row}>
      <Ionicons name={icon} size={21} color={strong ? c.text : c.soft} />
      <View style={styles.grow}>
        <Text style={[Typography.caption, { color: c.soft }]}>{label}</Text>
        <Text style={[Typography.body, strong && styles.strong, { color: c.text }]}>{words}</Text>
      </View>
    </View>
  );
}

function Note({ icon, children }: { icon: keyof typeof Ionicons.glyphMap; children: string }) {
  const c = useTable();
  return (
    <View style={[styles.note, { backgroundColor: c.quiet }]}>
      <Ionicons name={icon} size={20} color={c.text} />
      <Text style={[Typography.callout, styles.grow, { color: c.text }]}>{children}</Text>
    </View>
  );
}

function Words({ children }: { children: string }) {
  const c = useTable();
  return <Text style={[Typography.body, { color: c.text }]}>{children}</Text>;
}
function Soft({ children }: { children: string }) {
  const c = useTable();
  return <Text style={[Typography.callout, { color: c.soft }]}>{children}</Text>;
}

const styles = StyleSheet.create({
  top: { gap: Spacing.lg },
  scene: { borderRadius: Radii.xxl, overflow: 'hidden' },
  mark: { position: 'absolute', left: Spacing.md, top: Spacing.md },
  screens: { gap: Spacing.sm },
  screen: { width: 118, height: 210, borderRadius: Radii.lg },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg },
  names: { flex: 1, gap: 2 },
  grow: { flex: 1 },
  strong: { fontWeight: '600' },
  answers: { flexDirection: 'row', gap: Spacing.sm },
  run: { gap: Spacing.sm },
  panel: { borderRadius: Radii.xxl, padding: Spacing.lg, gap: Spacing.md },
  row: { flexDirection: 'row', gap: Spacing.md },
  files: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: Sizes.hitTarget },
  field: { gap: 2 },
  was: { textDecorationLine: 'line-through' },
  check: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: Sizes.hitTarget },
  note: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, borderRadius: Radii.lg, padding: Spacing.md },
  pressed: { opacity: 0.7 },
});
