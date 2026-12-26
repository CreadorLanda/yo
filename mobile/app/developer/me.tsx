import * as ImagePicker from 'expo-image-picker';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { DevGate } from '@/components/developer/dev-gate';
import { Card, ListRow } from '@/components/gallery/list-row';
import { AskedNote, PlainScreen } from '@/components/gallery/plain-screen';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { Spacing, Typography } from '@/constants/theme';
import { ApiError } from '@/data/api/client';
import { changeCreator } from '@/data/api/creators';
import { uploadMedia } from '@/data/api/media';
import { readSite, type Me } from '@/data/creations/studio-model';
import { showToast } from '@/data/toast-store';
import { useStanding } from '@/hooks/use-studio';
import { t } from '@/i18n';

/** What people see of whoever makes things: the name, the picture and a few words. */
export default function MyPageScreen() {
  return <DevGate><MyPage /></DevGate>;
}

function MyPage() {
  const standing = useStanding();
  const me = standing.value?.me;
  if (!me) return <PlainScreen title={t('developer.my_page')}><AskedNote state={standing.value ? 'missing' : standing.state} again={() => void standing.again()} title={t('developer.computer_first')} /></PlainScreen>;
  return <Form key={me.handle} me={me} onSaved={() => void standing.again()} />;
}

function Form({ me, onSaved }: { me: Me; onSaved: () => void }) {
  const c = useTable();
  const [name, setName] = useState(me.name);
  const [about, setAbout] = useState(me.about ?? '');
  const [site, setSite] = useState(me.site ?? '');
  const [busy, setBusy] = useState(false);
  const [picture, setPicture] = useState(me.avatar);
  const [sending, setSending] = useState(false);
  const wrongSite = !!site.trim() && !readSite(site);
  const same = name.trim() === me.name && about.trim() === (me.about ?? '') && site.trim() === (me.site ?? '');

  const save = async () => {
    setBusy(true);
    try {
      await changeCreator({ name: name.trim(), about: about.trim(), site: readSite(site) ?? '' });
      onSaved();
      showToast(t('developer.saved'), 'success');
    } catch (e) {
      showToast(t(e instanceof ApiError && e.code === 'invalid_request' ? 'developer.name_no' : 'gallery.failed'), 'error');
    } finally {
      setBusy(false);
    }
  };
  const pick = async () => {
    const got = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.85 });
    if (got.canceled) return;
    const [{ uri, mimeType }] = got.assets;
    const was = picture;
    setPicture(uri);
    setSending(true);
    try {
      const { id } = await uploadMedia({ uri, mimeType: mimeType ?? 'image/jpeg' });
      await changeCreator({ avatar_media_id: id });
      onSaved();
    } catch (e) {
      setPicture(was);
      showToast(t(e instanceof ApiError && e.code === 'invalid_avatar' ? 'developer.picture_yours' : 'gallery.failed'), 'error', 5000);
    } finally {
      setSending(false);
    }
  };
  return (
    <PlainScreen title={t('developer.my_page')} foot={<TableButton tone="main" label={t('developer.save')} disabled={same || wrongSite || name.trim().length < 2} busy={busy} onPress={() => void save()} />}>
      <View style={styles.head}>
        <Pressable onPress={() => void pick()} disabled={sending} style={({ pressed }) => pressed && styles.pressed} accessibilityRole="button" accessibilityLabel={t('developer.picture')}>
          <Avatar uri={picture} username={me.handle} size={92} />
          {sending ? <View style={styles.wait}><ActivityIndicator color={c.main} /></View> : null}
        </Pressable>
        <Text style={[Typography.callout, { color: c.soft }]}>{`@${me.handle}`}</Text>
        <TableButton small label={t('developer.picture')} disabled={sending} onPress={() => void pick()} />
      </View>
      <TextField label={t('developer.name')} value={name} onChangeText={setName} maxLength={40} />
      <TextField label={t('developer.about')} value={about} onChangeText={setAbout} maxLength={200} multiline />
      <TextField label={t('developer.site')} value={site} onChangeText={setSite} maxLength={200} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="exemplo.ao" error={wrongSite ? t('developer.site_wrong') : undefined} />
      <Card><ListRow icon="open-outline" title={t('developer.see_page')} onPress={() => router.push({ pathname: '/gallery/by/[handle]', params: { handle: me.handle } } as Href)} /></Card>
      {me.strikes ? <Text style={[Typography.callout, styles.middle, { color: c.text }]}>{t('developer.strikes', { count: me.strikes })}</Text> : null}
      {me.strikes ? <View style={styles.way}><TableButton small label={t('developer.answer')} onPress={() => router.push('/developer/answer' as Href)} /></View> : null}
    </PlainScreen>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'center', gap: Spacing.sm },
  wait: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  middle: { textAlign: 'center' },
  way: { alignSelf: 'center' },
  pressed: { opacity: 0.7 },
});
