import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { DevGate } from '@/components/developer/dev-gate';
import { PointRow, Points } from '@/components/creations/permission-row';
import { AskedNote, goBack, PlainScreen } from '@/components/gallery/plain-screen';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { ApiError } from '@/data/api/client';
import { becomeCreator } from '@/data/api/creators';
import { handleFrom, wrongHandle, type Standing } from '@/data/creations/studio-model';
import { getCurrentUser } from '@/data/auth-store';
import { showToast } from '@/data/toast-store';
import { useStanding } from '@/hooks/use-studio';
import { t } from '@/i18n';

const RULES = [
  { id: 'yours', icon: 'ribbon-outline' },
  { id: 'honest', icon: 'hand-left-outline' },
  { id: 'own', icon: 'brush-outline' },
  { id: 'seen', icon: 'eye-outline' },
  { id: 'number', icon: 'people-outline' },
] as const;

/** Becoming a creator: what to be called, and the rules in words that everybody reads. */
export default function JoinScreen() {
  return <DevGate><Join /></DevGate>;
}

function Join() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const standing = useStanding();
  if (!standing.value || standing.value.me || !standing.value.open) {
    return (
      <PlainScreen title={t('developer.join')}>
        {standing.value ? (
          <AskedNote state="missing" again={() => {}} title={t(standing.value.me ? 'developer.joined_title' : 'developer.invited_title')} body={t(standing.value.me ? 'developer.joined_body' : 'developer.invited_body')} />
        ) : (
          <AskedNote state={standing.state} again={() => void standing.again()} title={t('developer.none_title')} body={t('developer.none_body')} />
        )}
      </PlainScreen>
    );
  }
  return <Form standing={standing.value} onDone={() => void standing.again().then(() => (next && /^\/(developer|themes|filter)\//.test(next) ? router.replace(next as Href) : goBack()))} />;
}

function Form({ standing, onDone }: { standing: Standing; onDone: () => void }) {
  const c = useTable();
  const [name, setName] = useState(() => getCurrentUser()?.display_name?.slice(0, 40) ?? '');
  // It follows the name until somebody writes in it.
  const [own, setOwn] = useState<string | null>(null);
  const handle = own ?? handleFrom(name);
  const [about, setAbout] = useState('');
  const [yes, setYes] = useState(false);
  const [busy, setBusy] = useState(false);
  /** An address that the server said no to, and why. */
  const [no, setNo] = useState<{ handle: string; why: 'taken' | 'not_yours' } | null>(null);
  const wrong = handle ? wrongHandle(handle) : null;
  const ready = name.trim().length > 1 && !!handle && !wrong && no?.handle !== handle && yes;

  const join = async () => {
    setBusy(true);
    try {
      await becomeCreator({ name: name.trim(), handle, terms: standing.terms, ...(about.trim() ? { about: about.trim() } : {}) });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onDone();
    } catch (e) {
      const code = e instanceof ApiError ? e.code : '';
      if (code === 'handle_taken') setNo({ handle, why: 'taken' });
      else if (code === 'invalid_handle') setNo({ handle, why: 'not_yours' });
      else showToast(t(code === 'invalid_request' ? 'developer.name_no' : 'gallery.failed'), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <PlainScreen title={t('developer.join')} foot={<TableButton testID="join" tone="main" label={t('developer.join_yes')} disabled={!ready} busy={busy} onPress={() => void join()} />}>
      <TextField label={t('developer.name')} value={name} onChangeText={setName} maxLength={40} autoCapitalize="words" hint={t('developer.name_hint')} />
      <TextField
        label={t('developer.handle')}
        value={handle}
        onChangeText={(v) => setOwn(v.toLowerCase().replace(/\s+/g, '-').slice(0, 30))}
        maxLength={30}
        autoCapitalize="none"
        autoCorrect={false}
        leftAdornment={<Text style={[Typography.body, { color: c.soft }]}>@</Text>}
        hint={t('developer.handle_hint')}
        error={no && no.handle === handle ? t(`developer.handle_${no.why}`) : wrong ? t(`developer.handle_${wrong}`) : undefined}
      />
      <TextField label={t('developer.about')} value={about} onChangeText={setAbout} maxLength={200} multiline hint={t('developer.about_hint')} />
      <View style={[styles.rules, { backgroundColor: c.tile }]}>
        <Points title={t('developer.rules')}>
          {RULES.map(({ id, icon }) => <PointRow key={id} icon={icon} title={t(`developer.rule_${id}`)} />)}
        </Points>
      </View>
      <Pressable onPress={() => setYes(!yes)} style={({ pressed }) => [styles.yes, pressed && styles.pressed]} accessibilityRole="checkbox" aria-checked={yes} hitSlop={8}>
        <View style={[styles.box, { borderColor: yes ? c.main : c.soft, backgroundColor: yes ? c.main : undefined }]}>{yes ? <Ionicons name="checkmark" size={18} color={c.mainInk} /> : null}</View>
        <Text style={[Typography.body, styles.grow, { color: c.text }]}>{t('developer.rules_yes')}</Text>
      </Pressable>
    </PlainScreen>
  );
}

const styles = StyleSheet.create({
  rules: { borderRadius: Radii.xxl, padding: Spacing.lg },
  yes: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 44 },
  box: { width: 26, height: 26, borderRadius: Radii.sm, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1 },
  pressed: { opacity: 0.7 },
});
