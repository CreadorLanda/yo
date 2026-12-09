import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Spacing, Typography } from '@/constants/theme';

/**
 * An answer to a question, as it is shared on a story: the question on a dark
 * band, the answer under it. The band is not the story's colour: a text story
 * is that colour too, and the question sank into it. Never who wrote it — the person
 * answered the author, not the author's audience.
 *
 * Drawn the same in the composer and in the viewer, so what the author
 * places is what people see.
 */
export function AnswerCard({ question, answer }: { question: string; answer: string }) {
  return (
    <View style={styles.card}>
      <View style={styles.band}>
        <Text style={styles.question} numberOfLines={3}>
          {question}
        </Text>
      </View>
      <Text style={styles.answer}>{answer}</Text>
    </View>
  );
}

// Fixed colours, like the other stickers: a sticker sits on a photo, not on
// the app's theme, and must read the same over any of them.
const styles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    overflow: 'hidden',
  },
  band: { backgroundColor: '#111827', paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  question: { ...Typography.bodyStrong, color: '#FFFFFF', textAlign: 'center' },
  answer: {
    ...Typography.h3,
    color: '#111827',
    textAlign: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
  },
});
