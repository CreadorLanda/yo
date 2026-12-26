import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Findings } from '@/components/developer/findings';
import { ChatScene } from '@/components/gallery/chat-scene';
import { Chip } from '@/components/gallery/chips';
import { AskedNote, goBack, PlainScreen } from '@/components/gallery/plain-screen';
import { ProgressThread } from '@/components/gallery/progress-thread';
import { ThreadNote } from '@/components/gallery/thread-note';
import { Wear } from '@/components/gallery/wear';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { ThemeIcon } from '@/components/themes/theme-icon';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { CATEGORIES } from '@/data/creations/model';
import { publishTheme, sentTheme } from '@/data/creations/publish-theme';
import type { Finding, Me } from '@/data/creations/studio-model';
import { ABOUT_MOST, NAME_MOST, picturesOf, releaseAfter, type ThemeCategory } from '@/data/creations/theme-package';
import { drawView } from '@/data/draw-view';
import type { ThemePack } from '@/data/theme-model';
import { useThemeCatalog } from '@/data/theme-store';
import { showToast } from '@/data/toast-store';
import { useStanding } from '@/hooks/use-studio';
import { t } from '@/i18n';

/** Asked for larger than it is on the glass, so that it is sharp where it is shown larger. */
const ICON_DRAWN = 512;
const SCREEN_DRAWN = { width: 1080, height: 1920 };
const ACROSS = 640;

/** A theme of the editor on its way to the gallery. What is drawn here is what will be seen there. */
export default function PublishThemeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const pack = useThemeCatalog().find((p) => p.id === id && p.isOwned);
  const standing = useStanding();
  if (!pack) return <PlainScreen title={t('themes.publish_title')}><AskedNote state="missing" again={() => {}} /></PlainScreen>;
  if (!standing.value) return <PlainScreen title={t('themes.publish_title')}><AskedNote state={standing.state} again={() => void standing.again()} /></PlainScreen>;
  const { me } = standing.value;
  if (me && !me.closed) return <Sends pack={pack} me={me} />;
  return (
    <PlainScreen title={t('themes.publish_title')}>
      <ThreadNote how="empty" title={t(me ? 'themes.publish_closed' : 'themes.publish_first')} body={me ? me.closed?.reason : t('themes.publish_first_body')}>
        {me ? null : <TableButton tone="main" label={t('themes.publish_first_go')} onPress={() => router.push({ pathname: '/developer/join', params: { next: `/themes/publish?id=${id}` } } as Href)} />}
      </ThreadNote>
    </PlainScreen>
  );
}

type State = { is: 'writing' } | { is: 'sending'; at: number } | { is: 'sent'; id: string; out: boolean };

function Sends({ pack, me }: { pack: ThemePack; me: Me }) {
  const c = useTable();
  const before = sentTheme(pack.id);
  const [name, setName] = useState(pack.name.slice(0, NAME_MOST));
  const [pt, setPt] = useState(pack.description.slice(0, ABOUT_MOST));
  const [en, setEn] = useState('');
  const [category, setCategory] = useState<ThemeCategory>('minimal');
  const pictures = Object.keys(picturesOf(pack)).length > 0;
  const [mine, setMine] = useState(!pictures);
  const [state, setState] = useState<State>({ is: 'writing' });
  const [findings, setFindings] = useState<readonly Finding[]>([]);
  const icon = useRef<View>(null);
  const light = useRef<View>(null);
  const dark = useRef<View>(null);
  const w = (Math.min(useWindowDimensions().width, ACROSS) - Spacing.lg * 2 - Spacing.md) / 2;

  const send = async () => {
    setState({ is: 'sending', at: 0 });
    setFindings([]);
    let drawn: { icon: string; screens: string[] };
    try {
      const [first, ...screens] = await Promise.all([
        drawView(icon, { format: 'png', width: ICON_DRAWN, height: ICON_DRAWN }),
        ...[light, dark].map((ref) => drawView(ref, { format: 'jpg', ...SCREEN_DRAWN })),
      ]);
      drawn = { icon: first, screens };
    } catch {
      setState({ is: 'writing' });
      showToast(t('themes.publish_draw'), 'error');
      return;
    }
    try {
      const line = pt.trim();
      const sent = await publishTheme(pack, me.handle, { name: name.trim(), about: { pt: line, en: en.trim() || line }, category }, drawn, (at) => setState({ is: 'sending', at }));
      if (sent.ok) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setState({ is: 'sent', id: sent.id!, out: sent.version.state === 'public' });
        return;
      }
      setState({ is: 'writing' });
      if (sent.why === 'refused') setFindings(sent.findings);
      else showToast(t(`themes.publish_${sent.why}`), 'error', 5000);
    } catch {
      setState({ is: 'writing' });
      showToast(t('themes.publish_wrong'), 'error');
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
        <ThreadNote how="waiting" title={t(out ? 'themes.publish_out' : 'themes.publish_waits', { name: name.trim() })} body={t(out ? 'themes.publish_out_body' : 'themes.publish_waits_body')} />
      </PlainScreen>
    );
  }
  const sending = state.is === 'sending';
  return (
    <PlainScreen
      title={t('themes.publish_title')}
      foot={sending ? (
        <View style={[styles.wait, { backgroundColor: c.quiet }]} accessibilityRole="progressbar" accessibilityLabel={t('themes.publish_sending', { name: name.trim() })}>
          <ProgressThread at={state.at} h={30} />
        </View>
      ) : (
        <TableButton tone="main" label={before ? t('themes.publish_again', { release: releaseAfter(before.release) }) : t('themes.publish_send')} disabled={name.trim().length < 2 || pt.trim().length < 3 || !mine} onPress={() => void send()} />
      )}
    >
      {findings.length ? (
        <>
          <Text style={[Typography.h2, { color: c.text }]} accessibilityRole="header">{t('themes.publish_refused')}</Text>
          <Findings all={findings} />
        </>
      ) : null}
      <View style={styles.block}>
        <View style={styles.head}>
          <Wear pack={pack}><View style={styles.icon}><View ref={icon} collapsable={false}><ThemeIcon size={72} /></View></View></Wear>
          <View style={styles.grow}>
            <Text style={[Typography.h2, { color: c.text }]} numberOfLines={2}>{name.trim() || pack.name}</Text>
            <Text style={[Typography.callout, { color: c.soft }]}>{t('gallery.by', { name: me.name })}</Text>
          </View>
        </View>
        <Wear pack={pack}>
          <View style={styles.pair}>
            {(['light', 'dark'] as const).map((scheme) => (
              <View key={scheme} style={styles.scene}><View ref={scheme === 'light' ? light : dark} collapsable={false}><ChatScene w={w} h={w * (16 / 9)} scheme={scheme} /></View></View>
            ))}
          </View>
        </Wear>
      </View>
      <TextField label={t('themes.publish_name')} value={name} onChangeText={setName} maxLength={NAME_MOST} editable={!sending} />
      <TextField label={t('themes.publish_line')} value={pt} onChangeText={setPt} maxLength={ABOUT_MOST} hint={t('themes.publish_line_hint')} editable={!sending} />
      <TextField label={t('themes.publish_line_en')} value={en} onChangeText={setEn} maxLength={ABOUT_MOST} hint={t('themes.publish_line_en_hint')} editable={!sending} />
      <View style={styles.block}>
        <Text style={[Typography.label, { color: c.soft }]}>{t('themes.publish_category')}</Text>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {CATEGORIES.theme.map((k) => <Chip key={k} label={t(`gallery.cat_${k}`)} on={k === category} onPress={() => setCategory(k)} />)}
        </View>
      </View>
      {pictures ? (
        <Pressable onPress={() => setMine(!mine)} style={({ pressed }) => [styles.yes, pressed && styles.pressed]} accessibilityRole="checkbox" aria-checked={mine}>
          <Ionicons name={mine ? 'checkmark-circle' : 'ellipse-outline'} size={25} color={mine ? c.band : c.soft} />
          <Text style={[Typography.body, styles.grow, { color: c.text }]}>{t('themes.publish_pictures')}</Text>
        </Pressable>
      ) : null}
    </PlainScreen>
  );
}

const styles = StyleSheet.create({
  block: { gap: Spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg },
  icon: { borderRadius: 72 * 0.24, overflow: 'hidden' },
  grow: { flex: 1 },
  pair: { flexDirection: 'row', gap: Spacing.md },
  scene: { borderRadius: Radii.xl, overflow: 'hidden' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  yes: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: Sizes.hitTarget },
  wait: { minHeight: Sizes.control, borderRadius: Radii.pill, justifyContent: 'center', paddingHorizontal: Spacing.lg },
  pressed: { opacity: 0.7 },
});
