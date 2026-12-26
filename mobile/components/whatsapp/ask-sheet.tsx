import { Pressable, StyleSheet, View } from 'react-native';

import { PrimaryButton } from '@/components/ui/primary-button';
import { ScrollView, SheetModal } from '@/components/ui/sheet';
import { SheetGlass } from '@/components/ui/sheet-glass';
import { Text } from '@/components/ui/text';
import { AskLines } from '@/components/whatsapp/ask-card';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { AskLine, ImportAsk } from '@/data/whatsapp/ask';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * What the other side is about to receive (#771), word for word, before it
 * goes: choosing the wrong chat here would show one person what was said to
 * another.
 */
export function AskSheet({
  ask,
  to,
  nameOf,
  busy,
  onSend,
  onClose,
}: {
  /** Null keeps it closed. */
  ask: ImportAsk | null;
  /** Who is asked, by name. */
  to: string;
  nameOf: (from: AskLine['from']) => string;
  busy?: boolean;
  onSend: () => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  return (
    <SheetModal visible={ask !== null} onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose}>
        <Pressable style={styles.sheet}>
          <SheetGlass color={colors.surface} />
          <View style={[styles.grabber, { backgroundColor: colors.border }]} />
          <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
            {t(ask?.group ? 'wa_import.ask_send_title_group' : 'wa_import.ask_send_title', { name: to })}
          </Text>
          <Text style={[styles.body, { color: colors.textSecondary }]}>
            {t(ask?.group ? 'wa_import.ask_send_body_group' : 'wa_import.ask_send_body', { name: to })}
          </Text>
          <Text style={[styles.label, { color: colors.text }]}>{t('wa_import.ask_send_what')}</Text>
          <ScrollView style={styles.list}>
            {ask ? (
              <AskLines
                ask={ask}
                nameOf={nameOf}
                ink={{ text: colors.text, soft: colors.textSecondary, accent: colors.primary, onAccent: colors.onPrimary }}
              />
            ) : null}
          </ScrollView>
          <View style={styles.buttons}>
            <PrimaryButton label={t('wa_import.ask_send')} onPress={onSend} loading={busy} />
            <PrimaryButton label={t('common.cancel')} variant="secondary" onPress={onClose} disabled={busy} />
          </View>
        </Pressable>
      </Pressable>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxl,
    maxHeight: '88%',
    overflow: 'hidden',
  },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: Spacing.md },
  title: { ...Typography.h3, marginBottom: Spacing.xs },
  body: { ...Typography.body, fontSize: 14, lineHeight: 20 },
  label: { ...Typography.body, fontSize: 14, fontWeight: '600', marginTop: Spacing.md, marginBottom: Spacing.sm },
  list: { flexGrow: 0, flexShrink: 1 },
  buttons: { gap: Spacing.sm, marginTop: Spacing.lg },
});
