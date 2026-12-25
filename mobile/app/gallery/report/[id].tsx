import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CreationIcon } from '@/components/gallery/creation-icon';
import { ThreadNote } from '@/components/gallery/thread-note';
import { TitleBar } from '@/components/gallery/top-bar';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { DRAG_AWAY } from '@/components/ui/keyboard-away';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { reportCreation, REPORT_REASONS, type ReportReason } from '@/data/api/creations';
import { blockCreation, itemOf } from '@/data/creations/gallery';
import { uninstall } from '@/data/creations/install';
import { installed } from '@/data/creations/installed';
import { showToast } from '@/data/toast-store';
import { t } from '@/i18n';

const NOTE_MOST = 500;

/** Tells the team that something is wrong with a creation. Whoever made it never hears who said so. */
export default function ReportCreationScreen() {
  const c = useTable();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [it] = useState(() => itemOf(id) ?? installed(id) ?? null);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState('');
  const [state, setState] = useState<'asking' | 'sending' | 'sent'>('asking');
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const name = it?.name ?? id;

  const send = async () => {
    if (!reason) return;
    setState('sending');
    try {
      await reportCreation(id, reason, note.trim() || undefined);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setState('sent');
    } catch {
      setState('asking');
      showToast(t('gallery.failed'), 'error');
    }
  };
  const away = async () => {
    try {
      await blockCreation(id, true);
      await uninstall(id);
      showToast(t('gallery.blocked', { name }), 'success');
      back();
    } catch {
      showToast(t('gallery.failed'), 'error');
    }
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: c.ground }]} edges={['top', 'bottom']}>
      <ScreenBackdrop veil={c.veil} />
      <TitleBar title={state === 'sent' ? '' : t('gallery.report')} onBack={back} />
      {state === 'sent' ? (
        <View style={styles.sent}>
          <ThreadNote how="waiting" title={t('gallery.report_sent')} body={t('gallery.report_next')}>
            <TableButton tone="main" label={t('gallery.report_done')} onPress={back} />
            <TableButton label={t('gallery.report_hide', { name })} onPress={() => void away()} />
          </ThreadNote>
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.body} keyboardDismissMode={DRAG_AWAY} keyboardShouldPersistTaps="handled">
            <View style={styles.head}>
              <CreationIcon uri={it?.icon} name={name} size={52} />
              <View style={styles.grow}>
                <Text style={[Typography.h3, { color: c.text }]}>{name}</Text>
                <Text style={[Typography.callout, { color: c.soft }]}>{t('gallery.report_body')}</Text>
              </View>
            </View>
            <View style={[styles.list, { backgroundColor: c.tile }]} accessibilityRole="radiogroup">
              {REPORT_REASONS.map((r, i) => (
                <Pressable
                  key={r}
                  onPress={() => {
                    void Haptics.selectionAsync().catch(() => {});
                    setReason(r);
                  }}
                  style={({ pressed }) => [styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }, pressed && styles.pressed]}
                  accessibilityRole="radio"
                  aria-checked={reason === r}
                >
                  <Text style={[Typography.body, styles.grow, { color: c.text }, reason === r && styles.picked]}>{t(`gallery.reason_${r}`)}</Text>
                  <Ionicons name={reason === r ? 'checkmark-circle' : 'ellipse-outline'} size={23} color={reason === r ? c.band : c.line} />
                </Pressable>
              ))}
            </View>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder={t('gallery.report_note')}
              placeholderTextColor={c.soft}
              accessibilityLabel={t('gallery.report_note')}
              multiline
              maxLength={NOTE_MOST}
              style={[Typography.body, styles.note, { color: c.text, backgroundColor: c.tile }]}
            />
          </ScrollView>
          <View style={styles.foot}>
            <TableButton tone="main" label={t('gallery.report_send')} disabled={!reason} busy={state === 'sending'} onPress={() => void send()} />
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  sent: { flex: 1, justifyContent: 'center' },
  body: { width: '100%', maxWidth: 640, alignSelf: 'center', padding: Spacing.lg, gap: Spacing.xl },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  grow: { flex: 1 },
  list: { borderRadius: Radii.xl, overflow: 'hidden' },
  row: { minHeight: Sizes.control, flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  picked: { fontWeight: '600' },
  pressed: { opacity: 0.6 },
  note: { minHeight: 108, borderRadius: Radii.xl, padding: Spacing.lg, textAlignVertical: 'top' },
  foot: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: Spacing.lg, paddingBottom: Spacing.md },
});
