import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { CreationIcon } from '@/components/gallery/creation-icon';
import { AskedNote, goBack, PlainScreen } from '@/components/gallery/plain-screen';
import { ThreadNote } from '@/components/gallery/thread-note';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { ApiError } from '@/data/api/client';
import { sendFeedback } from '@/data/api/testing';
import { installedUnder } from '@/data/creations/installed';
import { dropShot, shotOf } from '@/data/creations/shot';
import { buildTested, type Trial } from '@/data/creations/testing-model';
import { phoneParts, thisPhone } from '@/data/this-phone';
import { showToast } from '@/data/toast-store';
import { useTest } from '@/hooks/use-testing';
import { t } from '@/i18n';

const TEXT_MOST = 1000;
/** Enough to read small letters on the screen of a phone, and well under the 2 MB that the server takes. */
const TALL_MOST = 1600;

/** A few words to whoever made what is being tested, with a picture only if the person looked at it first. */
export default function CommentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const test = useTest(id);
  useEffect(() => dropShot, []);
  if (!test.value) {
    return <PlainScreen title={t('testing.comment')}><AskedNote state={test.state} again={() => void test.again()} title={t('testing.over_title')} body={t('testing.over_body')} /></PlainScreen>;
  }
  return <Writes trial={test.value} build={buildTested(test.value, installedUnder(id))} />;
}

type Picture = { uri: string; /** It goes with the comment: they looked at it and said so, or chose it themselves. */ goes: boolean; seen: boolean };

function Writes({ trial, build }: { trial: Trial; build: string }) {
  const c = useTable();
  const { item } = trial;
  const [text, setText] = useState('');
  const [picture, setPicture] = useState<Picture | null>(() => {
    const uri = shotOf(item.id);
    return uri ? { uri, goes: false, seen: false } : null;
  });
  const [state, setState] = useState<'writing' | 'sending' | 'sent'>('writing');

  const choose = async () => {
    const got = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (!got.canceled) setPicture({ uri: got.assets[0].uri, goes: true, seen: true });
  };
  const send = async () => {
    setState('sending');
    try {
      const form = new FormData();
      form.append('text', text.trim());
      form.append('build', build);
      form.append('device', JSON.stringify(phoneParts()));
      if (picture?.goes) await joinPicture(form, picture.uri);
      await sendFeedback(item.id, form);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setState('sent');
    } catch (e) {
      setState('writing');
      const word = e instanceof ApiError ? e.code : '';
      showToast(t(e instanceof BadPicture || word === 'too_big' ? 'testing.picture_no' : word === 'rate_limited' ? 'testing.comment_wait' : 'gallery.failed'), 'error');
    }
  };

  if (state === 'sent') {
    return (
      <PlainScreen foot={<TableButton tone="main" label={t('testing.sent_back')} onPress={goBack} />}>
        <ThreadNote how="waiting" title={t('testing.sent_title')} body={t('testing.sent_body', { name: item.by.name })} />
      </PlainScreen>
    );
  }
  return (
    <PlainScreen title={t('testing.comment')} foot={<TableButton tone="main" label={t('testing.send')} disabled={!text.trim()} busy={state === 'sending'} onPress={() => void send()} />}>
      <View style={styles.head}>
        <CreationIcon uri={item.icon} name={item.name} size={52} />
        <View style={styles.grow}>
          <Text style={[Typography.h3, { color: c.text }]}>{item.name}</Text>
          <Text style={[Typography.callout, { color: c.soft }]}>{t('testing.comment_for', { name: item.by.name })}</Text>
        </View>
      </View>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={t('testing.comment_hint')}
        placeholderTextColor={c.soft}
        accessibilityLabel={t('testing.comment_hint')}
        multiline
        maxLength={TEXT_MOST}
        style={[Typography.body, styles.text, { color: c.text, backgroundColor: c.tile }]}
      />
      {picture ? <Shot picture={picture} onChange={setPicture} onChoose={() => void choose()} /> : <View style={styles.small}><TableButton small icon="image-outline" label={t('testing.picture')} onPress={() => void choose()} /></View>}
      <Text style={[Typography.caption, { color: c.soft }]}>{t('testing.also_goes', { release: trial.release, phone: thisPhone() })}</Text>
    </PlainScreen>
  );
}

/** The picture of the screen: covered until they want to see it, and going nowhere until they say so. */
function Shot({ picture, onChange, onChoose }: { picture: Picture; onChange: (next: Picture | null) => void; onChoose: () => void }) {
  const c = useTable();
  const [shape, setShape] = useState(9 / 16);
  if (!picture.seen) {
    return (
      <View style={[styles.covered, { backgroundColor: c.tile }]}>
        <View style={[styles.lid, { backgroundColor: c.quiet }]}><Ionicons name="eye-off-outline" size={22} color={c.soft} /></View>
        <View style={styles.grow}>
          <Text style={[Typography.body, { color: c.text }]}>{t('testing.picture_screen')}</Text>
          <Text style={[Typography.caption, { color: c.soft }]}>{t('testing.picture_hidden')}</Text>
        </View>
        <TableButton small label={t('testing.picture_see')} onPress={() => onChange({ ...picture, seen: true })} />
      </View>
    );
  }
  return (
    <View style={[styles.shown, { backgroundColor: c.tile }]}>
      <Image source={picture.uri} style={[styles.picture, { aspectRatio: shape, backgroundColor: c.quiet }]} contentFit="contain" transition={160} accessibilityLabel={t('testing.picture_screen')} onLoad={({ source }) => setShape(source.width / Math.max(1, source.height))} />
      {picture.goes ? (
        <View style={styles.goes}>
          <Ionicons name="checkmark-circle" size={20} color={c.band} />
          <Text style={[Typography.callout, styles.grow, { color: c.text }]}>{t('testing.picture_goes')}</Text>
          <TableButton small label={t('testing.picture_take')} onPress={() => onChange(null)} />
        </View>
      ) : (
        <View style={styles.ways}>
          <TableButton small tone="main" label={t('testing.picture_join')} onPress={() => onChange({ ...picture, goes: true })} />
          <TableButton small label={t('testing.picture_drop')} onPress={() => onChange(null)} />
          <TableButton small label={t('testing.picture_other')} onPress={onChoose} />
        </View>
      )}
    </View>
  );
}

class BadPicture extends Error {}

/** Made small enough here, and into a kind of picture that carries nothing of the phone or of where it was taken. */
async function joinPicture(form: FormData, uri: string): Promise<void> {
  try {
    const whole = await ImageManipulator.manipulate(uri).renderAsync();
    const drawn = whole.height > TALL_MOST ? await ImageManipulator.manipulate(whole).resize({ height: TALL_MOST }).renderAsync() : whole;
    const { uri: small } = await drawn.saveAsync({ format: SaveFormat.JPEG, compress: 0.72 });
    if (Platform.OS === 'web') form.append('picture', await (await fetch(small)).blob(), 'screen.jpg');
    else form.append('picture', { uri: small, name: 'screen.jpg', type: 'image/jpeg' } as unknown as Blob);
  } catch {
    throw new BadPicture();
  }
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  grow: { flex: 1 },
  text: { minHeight: 150, borderRadius: Radii.xl, padding: Spacing.lg, textAlignVertical: 'top' },
  small: { flexDirection: 'row' },
  covered: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, borderRadius: Radii.xl, padding: Spacing.md },
  lid: { width: 46, height: 62, borderRadius: Radii.md, alignItems: 'center', justifyContent: 'center' },
  shown: { borderRadius: Radii.xl, padding: Spacing.md, gap: Spacing.md },
  picture: { alignSelf: 'center', height: 288, maxWidth: '100%', borderRadius: Radii.lg },
  goes: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.xs },
  ways: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
});
