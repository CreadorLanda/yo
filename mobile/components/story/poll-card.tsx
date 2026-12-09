import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { StoryPoll } from '@/data/mock';
import { t } from '@/i18n';

/**
 * A poll on a story that can be answered.
 *
 * Before voting, the options are plain buttons, so nobody is nudged by the
 * counts. After voting, or when it is your own poll, every option shows its
 * share as a filled bar with the percentage, the way Instagram does.
 */
export function PollCard({
  question,
  options,
  poll,
  accent,
  isOwn,
  onVote,
}: {
  question: string;
  options: string[];
  poll?: StoryPoll;
  accent: string;
  isOwn: boolean;
  onVote: (option: number) => void;
}) {
  const myVote = poll?.myVote;
  const showResults = isOwn || myVote != null;
  const total = poll?.total ?? 0;

  return (
    <View style={styles.card}>
      <Text style={styles.eyebrow}>{t('stories.poll_mode')}</Text>
      <Text style={styles.question}>{question}</Text>
      {options.map((option, i) => {
        const count = poll?.counts[i] ?? 0;
        const share = total > 0 ? count / total : 0;
        return (
          <Pressable
            key={`poll-option-${i}`}
            accessibilityRole="button"
            accessibilityState={{ selected: myVote === i, disabled: isOwn }}
            disabled={isOwn}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onVote(i);
            }}
            style={({ pressed }) => [styles.option, pressed && !isOwn && styles.optionPressed]}
          >
            {showResults ? <ShareBar share={share} color={accent} /> : null}
            <Text
              style={[styles.optionText, showResults && styles.optionTextResult, myVote === i && { color: accent }]}
              numberOfLines={1}
            >
              {option}
            </Text>
            {showResults ? <Text style={styles.percent}>{Math.round(share * 100)}%</Text> : null}
          </Pressable>
        );
      })}
      {showResults ? (
        <Text style={styles.total}>
          {total === 1 ? t('stories.poll_votes_one') : t('stories.poll_votes', { count: total })}
        </Text>
      ) : null}
    </View>
  );
}

function ShareBar({ share, color }: { share: number; color: string }) {
  const style = useAnimatedStyle(() => ({ width: withTiming(`${share * 100}%`, { duration: 320 }) }), [share]);
  return <Animated.View pointerEvents="none" style={[styles.bar, { backgroundColor: color }, style]} />;
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: '#FFF',
    borderRadius: 22,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  eyebrow: {
    ...Typography.micro,
    color: '#6B7280',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  question: { ...Typography.h3, color: '#111827' },
  option: {
    minHeight: 46,
    borderRadius: Radii.lg,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    paddingHorizontal: Spacing.md,
    overflow: 'hidden',
  },
  optionPressed: { opacity: 0.7 },
  bar: { position: 'absolute', left: 0, top: 0, bottom: 0, opacity: 0.22 },
  optionText: { ...Typography.bodyStrong, color: '#111827' },
  optionTextResult: { flex: 1 },
  percent: { ...Typography.bodyStrong, color: '#111827' },
  total: { ...Typography.caption, color: '#6B7280', textAlign: 'center' },
});
