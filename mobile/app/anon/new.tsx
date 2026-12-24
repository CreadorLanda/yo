import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IdentityChoice, TTLChoice } from '@/components/anon/identity-choice';
import { DRAG_AWAY } from '@/components/ui/keyboard-away';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { createAnonGroup } from '@/data/api/anon';
import { ANON_DEFAULT_TTL } from '@/data/anon-model';
import { refreshAnon } from '@/data/anon-store';
import { appAlert } from '@/data/dialog-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** Create an anonymous group: name, expiry, and how the creator appears. */
export default function NewAnonGroupScreen() {
  const { colors, isDark } = useTheme();
  const [title, setTitle] = useState('');
  const [ttl, setTtl] = useState<number>(ANON_DEFAULT_TTL);
  const [anonymous, setAnonymous] = useState(true);
  const [busy, setBusy] = useState(false);
  const canCreate = title.trim().length > 0 && !busy;

  const create = async () => {
    if (!canCreate) return;
    setBusy(true);
    try {
      const c = await createAnonGroup(title.trim(), ttl, anonymous);
      void refreshAnon();
      router.replace(`/anon/${c.id}`);
    } catch {
      appAlert(t('anon_conv.new_group'), t('anon_conv.create_failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <ScreenBackdrop />
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('common.back')}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={[styles.title, { color: colors.text }]}>{t('anon_conv.new_group')}</Text>
        <View style={{ width: 26 }} />
      </View>
      <ScrollView keyboardDismissMode={DRAG_AWAY} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Text style={[styles.section, { color: colors.textSecondary }]}>{t('anon_conv.group_name')}</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          maxLength={80}
          placeholder={t('anon_conv.group_name_placeholder')}
          placeholderTextColor={colors.textMuted}
          style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
        />
        <Text style={[styles.section, { color: colors.textSecondary }]}>{t('anon_conv.expiry')}</Text>
        <TTLChoice value={ttl} onChange={setTtl} />
        <Text style={[styles.section, { color: colors.textSecondary }]}>{t('anon_conv.appear_as')}</Text>
        <IdentityChoice anonymous={anonymous} onChange={setAnonymous} />
        <Text style={[styles.notice, { color: colors.textMuted }]}>{t('anon_conv.not_e2ee')}</Text>
      </ScrollView>
      <Pressable
        onPress={() => void create()}
        disabled={!canCreate}
        style={[styles.cta, { backgroundColor: colors.primary }, !canCreate && { opacity: 0.5 }]}
        accessibilityRole="button"
        accessibilityState={{ disabled: !canCreate }}
      >
        <Text style={[styles.ctaText, { color: colors.onPrimary }]}>{t('anon_conv.create')}</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { ...Typography.h3 },
  body: { padding: Spacing.lg, gap: Spacing.sm },
  section: { ...Typography.label, marginTop: Spacing.md },
  input: { ...Typography.body, borderWidth: 1, borderRadius: Radii.lg, paddingHorizontal: Spacing.md, minHeight: 48 },
  notice: { ...Typography.caption, marginTop: Spacing.lg },
  cta: { margin: Spacing.lg, minHeight: 48, borderRadius: Radii.lg, alignItems: 'center', justifyContent: 'center' },
  ctaText: { ...Typography.bodyStrong },
});
