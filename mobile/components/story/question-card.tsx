import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { t } from '@/i18n';

/** A question on a story. With no `onPress` the button is only drawn. */
export function QuestionCard({ question, accent, label, onPress }: {
  question?: string;
  accent: string;
  label: string;
  onPress?: () => void;
}) {
  return (
    <View style={styles.card}>
      <Text style={styles.eyebrow}>{t('stories.question_mode')}</Text>
      <Text style={styles.question}>{question}</Text>
      <Pressable onPress={onPress} disabled={!onPress} accessibilityRole="button" style={styles.answer}>
        <Text style={[styles.answerText, { color: accent }]}>{label}</Text>
      </Pressable>
    </View>
  );
}

// Fixed colours, like the other stickers: a sticker sits on a photo, not on
// the app's theme, and must read the same over any of them.
const styles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: '#FFF',
    borderRadius: 22,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  eyebrow: { ...Typography.micro, color: '#6B7280', textTransform: 'uppercase', letterSpacing: 0.8 },
  question: { ...Typography.h3, color: '#111827' },
  answer: {
    minHeight: 46,
    borderRadius: Radii.lg,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  answerText: { ...Typography.bodyStrong },
});
