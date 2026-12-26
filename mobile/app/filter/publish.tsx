import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Findings } from '@/components/developer/findings';
import { Chip } from '@/components/gallery/chips';
import { AskedNote, goBack, PlainScreen } from '@/components/gallery/plain-screen';
import { ProgressThread } from '@/components/gallery/progress-thread';
import { ThreadNote } from '@/components/gallery/thread-note';
import { LensStill } from '@/components/lens/lens-still';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import type { FilterCategory } from '@/data/creations/filter-package';
import { CATEGORIES } from '@/data/creations/model';
import { publishFilter } from '@/data/creations/publish-filter';
import type { Finding, Me } from '@/data/creations/studio-model';
import { ABOUT_MOST, NAME_MOST, releaseAfter } from '@/data/creations/theme-package';
import { useMadeHere, type MadeHere } from '@/data/lens/made-here';
import { SAMPLES, sampleUri, type Sample } from '@/data/lens/samples';
import { showToast } from '@/data/toast-store';
import { useStanding } from '@/hooks/use-studio';
import { t } from '@/i18n';

const ACROSS = 640;
const SMALL = 60;

/** A filter that was made here, on its way to the gallery. What is drawn here is what will be seen there. */
export default function PublishFilterScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const made = useMadeHere().find((m) => m.id === id);
  const standing = useStanding();
  const title = t('lens.publish_title');
  if (!made) return <PlainScreen title={title}><AskedNote state="missing" again={() => {}} /></PlainScreen>;
  if (!standing.value) return <PlainScreen title={title}><AskedNote state={standing.state} again={() => void standing.again()} /></PlainScreen>;
  const { me } = standing.value;
  if (me && !me.closed) return <Sends made={made} me={me} />;
  return (
    <PlainScreen title={title}>
      <ThreadNote how="empty" title={t(me ? 'themes.publish_closed' : 'themes.publish_first')} body={me ? me.closed?.reason : t('themes.publish_first_body')}>
        {me ? null : <TableButton tone="main" label={t('themes.publish_first_go')} onPress={() => router.push({ pathname: '/developer/join', params: { next: `/filter/publish?id=${id}` } } as Href)} />}
      </ThreadNote>
    </PlainScreen>
  );
}

type State = { is: 'writing' } | { is: 'sending'; at: number } | { is: 'sent'; id: string; out: boolean };

function Sends({ made, me }: { made: MadeHere; me: Me }) {
  const c = useTable();
  const [name, setName] = useState(made.name);
  const [pt, setPt] = useState('');
  const [en, setEn] = useState('');
  const [category, setCategory] = useState<FilterCategory>('color');
  const [state, setState] = useState<State>({ is: 'writing' });
  const [findings, setFindings] = useState<readonly Finding[]>([]);
  // One of ours to begin with: a photo of somebody goes to everybody only when they choose it.
  const [ours, setOurs] = useState<Partial<Record<Sample, string>>>({});
  const [picture, setPicture] = useState<{ uri: string; sample?: Sample } | null>(null);
  const [mine, setMine] = useState(false);
  const w = (Math.min(useWindowDimensions().width, ACROSS) - Spacing.lg * 2 - Spacing.md) / 2;

  useEffect(() => {
    let on = true;
    void Promise.all(SAMPLES.map(async (s) => [s, await sampleUri(s)] as const)).then((all) => {
      if (!on) return;
      setOurs(Object.fromEntries(all));
      setPicture((p) => p ?? { uri: all[0][1], sample: all[0][0] });
    });
    return () => {
      on = false;
    };
  }, []);

  const own = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.92, allowsEditing: true, aspect: [3, 4] });
    if (result.canceled || !result.assets[0]) return;
    setPicture({ uri: result.assets[0].uri });
    setMine(false);
  };

  const send = async () => {
    if (!picture) return;
    setState({ is: 'sending', at: 0 });
    setFindings([]);
    try {
      const line = pt.trim();
      const sent = await publishFilter(made, me.handle, { name: name.trim(), about: { pt: line, en: en.trim() || line }, category }, picture.uri, (at) => setState({ is: 'sending', at }));
      if (sent.ok) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        return setState({ is: 'sent', id: sent.id, out: sent.version.state === 'public' });
      }
      setState({ is: 'writing' });
      if (sent.why === 'refused') setFindings(sent.findings);
      else showToast(t(`themes.publish_${sent.why}`), 'error', 5000);
    } catch {
      setState({ is: 'writing' });
      showToast(t('themes.publish_draw'), 'error');
    }
  };

  if (state.is === 'sent') {
    const { id, out } = state;
    return (
      <PlainScreen foot={
        <>
          <TableButton tone="main" label={t(out ? 'gallery.see_page' : 'themes.publish_see')} onPress={() => router.replace((out ? { pathname: '/gallery/[id]', params: { id } } : { pathname: '/developer/made/[id]', params: { id } }) as Href)} />
          <TableButton label={t('common.close')} onPress={goBack} />
        </>
      }>
        <ThreadNote how="waiting" title={t(out ? 'themes.publish_out' : 'themes.publish_waits', { name: name.trim() })} body={t(out ? 'lens.publish_out_body' : 'themes.publish_waits_body')} />
      </PlainScreen>
    );
  }
  const sending = state.is === 'sending';
  const allowed = !!picture && (!!picture.sample || mine);
  const wear = { id: made.id, controls: [], seed: 0.4 };
  return (
    <PlainScreen
      title={t('lens.publish_title')}
      foot={sending ? (
        <View style={[styles.wait, { backgroundColor: c.quiet }]} accessibilityRole="progressbar" accessibilityLabel={t('themes.publish_sending', { name: name.trim() })}>
          <ProgressThread at={state.at} h={30} />
        </View>
      ) : (
        <TableButton tone="main" label={made.sent ? t('themes.publish_again', { release: releaseAfter(made.sent.release) }) : t('themes.publish_send')} disabled={name.trim().length < 2 || pt.trim().length < 3 || !allowed} onPress={() => void send()} />
      )}
    >
      {findings.length ? (
        <>
          <Text style={[Typography.h2, { color: c.text }]} accessibilityRole="header">{t('themes.publish_refused')}</Text>
          <Findings all={findings} />
        </>
      ) : null}
      <View style={styles.block}>
        <View style={styles.pair}>
          {(['before', 'after'] as const).map((side) => (
            <View key={side} style={styles.side}>
              <View style={[styles.scene, { width: w, height: (w * 4) / 3, backgroundColor: c.quiet }]}>
                {!picture ? null : side === 'before' ? <Image source={{ uri: picture.uri }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <LensStill uri={picture.uri} wear={wear} style={StyleSheet.absoluteFill} />}
              </View>
              <Text style={[Typography.caption, styles.under, { color: c.soft }]}>{t(`lens.${side}`)}</Text>
            </View>
          ))}
        </View>
        <Text style={[Typography.label, { color: c.soft }]}>{t('lens.publish_picture')}</Text>
        <View style={styles.pictures} accessibilityRole="radiogroup">
          {SAMPLES.map((s) => (
            <Pressable key={s} onPress={() => ours[s] && setPicture({ uri: ours[s], sample: s })} style={[styles.small, { borderColor: picture?.sample === s ? c.band : 'transparent' }]} accessibilityRole="radio" accessibilityState={{ checked: picture?.sample === s }} accessibilityLabel={t(`lens.sample_${s}`)}>
              {ours[s] ? <Image source={{ uri: ours[s] }} style={styles.smallPicture} contentFit="cover" /> : null}
            </Pressable>
          ))}
          <Pressable onPress={() => void own()} style={[styles.small, { borderColor: picture && !picture.sample ? c.band : 'transparent' }]} accessibilityRole="radio" accessibilityState={{ checked: !!picture && !picture.sample }} accessibilityLabel={t('lens.from_photo')}>
            <View style={[styles.smallPicture, styles.add, { backgroundColor: c.quiet }]}>
              <Ionicons name="images-outline" size={22} color={c.text} />
            </View>
          </Pressable>
        </View>
        {picture && !picture.sample ? (
          <Pressable onPress={() => setMine(!mine)} style={({ pressed }) => [styles.yes, pressed && styles.pressed]} accessibilityRole="checkbox" aria-checked={mine}>
            <Ionicons name={mine ? 'checkmark-circle' : 'ellipse-outline'} size={25} color={mine ? c.band : c.soft} />
            <Text style={[Typography.body, styles.grow, { color: c.text }]}>{t('lens.publish_mine')}</Text>
          </Pressable>
        ) : null}
      </View>
      <TextField label={t('themes.publish_name')} value={name} onChangeText={setName} maxLength={NAME_MOST} editable={!sending} />
      <TextField label={t('themes.publish_line')} value={pt} onChangeText={setPt} maxLength={ABOUT_MOST} hint={t('lens.publish_line_hint')} editable={!sending} />
      <TextField label={t('themes.publish_line_en')} value={en} onChangeText={setEn} maxLength={ABOUT_MOST} hint={t('themes.publish_line_en_hint')} editable={!sending} />
      <View style={styles.block}>
        <Text style={[Typography.label, { color: c.soft }]}>{t('themes.publish_category')}</Text>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {CATEGORIES.filter.map((k) => <Chip key={k} label={t(`gallery.cat_${k}`)} on={k === category} onPress={() => setCategory(k)} />)}
        </View>
      </View>
    </PlainScreen>
  );
}

const styles = StyleSheet.create({
  block: { gap: Spacing.md },
  grow: { flex: 1 },
  pair: { flexDirection: 'row', gap: Spacing.md },
  side: { gap: Spacing.xs },
  under: { textAlign: 'center' },
  scene: { borderRadius: Radii.xl, overflow: 'hidden' },
  pictures: { flexDirection: 'row', gap: Spacing.sm },
  small: { width: SMALL, height: SMALL, borderRadius: Radii.lg, borderWidth: 2, padding: 2 },
  smallPicture: { flex: 1, borderRadius: Radii.lg - 3 },
  add: { alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  yes: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: Sizes.hitTarget },
  wait: { minHeight: Sizes.control, borderRadius: Radii.pill, justifyContent: 'center', paddingHorizontal: Spacing.lg },
  pressed: { opacity: 0.7 },
});
