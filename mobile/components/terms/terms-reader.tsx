import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { Sizes, Spacing, Typography } from '@/constants/theme';
import { TERMS_VERSION, termsDate } from '@/data/terms/model';
import { termsText } from '@/data/terms/text';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, t } from '@/i18n';

/** The terms in full. The same page before accepting them and from Settings. */
export function TermsReader({ onBack }: { onBack: () => void }) {
  const { colors } = useTheme();
  const locale = getLocale();
  const text = termsText(locale);
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <ScreenBackdrop />
      <View style={[styles.header, { borderBottomColor: colors.divider }]}>
        <Pressable
          onPress={onBack}
          hitSlop={12}
          style={styles.side}
          accessibilityRole="button"
          accessibilityLabel={t('auth.back')}
        >
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]} accessibilityRole="header" numberOfLines={1}>
          {text.title}
        </Text>
        <View style={styles.side} />
      </View>
      <ScrollView contentContainerStyle={styles.page}>
        <Text style={[styles.date, { color: colors.textSecondary }]}>
          {t('terms.in_force', { date: termsDate(TERMS_VERSION, locale) })}
        </Text>
        <Text style={[styles.text, { color: colors.text }]}>{text.intro}</Text>
        {text.sections.map((s, i) => (
          <View key={s.title} style={styles.section}>
            <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
              {`${i + 1}. ${s.title}`}
            </Text>
            {s.body.map((block, j) =>
              typeof block === 'string' ? (
                <Text key={j} style={[styles.text, { color: colors.text }]}>
                  {block}
                </Text>
              ) : (
                <View key={j} style={styles.list}>
                  {block.map((item) => (
                    <View key={item} style={styles.item}>
                      <View style={[styles.dot, { backgroundColor: colors.primary }]} />
                      <Text style={[styles.text, styles.itemText, { color: colors.text }]}>{item}</Text>
                    </View>
                  ))}
                </View>
              ),
            )}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: Sizes.control,
    paddingHorizontal: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  side: { width: Sizes.hitTarget, height: Sizes.hitTarget, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { ...Typography.h3, flex: 1, textAlign: 'center' },
  page: { width: '100%', maxWidth: 640, alignSelf: 'center', padding: Spacing.xl, gap: Spacing.md },
  date: { ...Typography.caption },
  section: { gap: Spacing.sm, marginTop: Spacing.lg },
  title: { ...Typography.h3 },
  text: { ...Typography.callout, lineHeight: 22 },
  list: { gap: Spacing.sm },
  item: { flexDirection: 'row', gap: Spacing.md },
  itemText: { flex: 1 },
  /** Centred on the first line of its point. */
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 8 },
});
