import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTable } from '@/components/play/table-theme';
import { ProgressThread } from '@/components/gallery/progress-thread';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import type { Main } from '@/data/creations/main-action';
import type { Item } from '@/data/creations/model';
import { useMainAction, type Spotted } from '@/hooks/use-main-action';
import { t } from '@/i18n';

/** Words that say how things are, and are not a button. */
const STILL: readonly Main[] = ['using', 'there', 'stopped'];
const wordOf = (main: Main) => t(`gallery.do_${main}`);

/** The main button of a creation as it is on a card: small, with the one word that says what it does. */
export function MainPill({ item, spot, test }: { item: Item; spot: Spotted; test?: boolean }) {
  const c = useTable();
  const { main, act, progress } = useMainAction(item, spot, test);
  const still = STILL.includes(main);
  const word = wordOf(main);
  return (
    <Pressable
      onPress={act}
      disabled={still || progress !== null}
      hitSlop={6}
      style={({ pressed }) => [styles.pill, { backgroundColor: still || progress !== null ? c.quiet : c.main }, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${word}: ${item.name}`}
      aria-disabled={still}
      aria-busy={progress !== null}
    >
      {progress !== null ? <View style={styles.thread}><ProgressThread at={progress} w={52} h={22} /></View> : <Text style={[Typography.label, { color: still ? c.soft : c.mainInk }]}>{word}</Text>}
    </Pressable>
  );
}

/** The same on the page of a creation, across it. While its files come, the thread is drawn in its place, and it is tied when they are here. */
export function MainButton({ item, spot, test }: { item: Item; spot: Spotted; test?: boolean }) {
  const c = useTable();
  const { main, act, progress, stop: cancel } = useMainAction(item, spot, test);
  const still = STILL.includes(main);
  const word = wordOf(main);
  if (progress !== null) {
    return (
      <View style={[styles.button, styles.wait, { backgroundColor: c.quiet }]} accessibilityRole="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} accessibilityLabel={t('gallery.bringing', { name: item.name })}>
        <View style={styles.fill}><ProgressThread at={progress} h={30} /></View>
        <Pressable onPress={cancel} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('common.cancel')} style={({ pressed }) => pressed && styles.pressed}>
          <Ionicons name="close" size={22} color={c.soft} />
        </Pressable>
      </View>
    );
  }
  return (
    <Pressable
      onPress={act}
      disabled={still}
      style={({ pressed }) => [styles.button, { backgroundColor: still ? c.quiet : c.main }, pressed && styles.held]}
      accessibilityRole="button"
      accessibilityLabel={word}
      aria-disabled={still}
    >
      {main === 'using' || main === 'there' ? <Ionicons name="checkmark" size={20} color={c.soft} /> : null}
      <Text style={[Typography.bodyStrong, { color: still ? c.soft : c.mainInk }]} numberOfLines={1}>{word}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: { minHeight: 36, minWidth: 74, borderRadius: Radii.pill, paddingHorizontal: Spacing.lg, alignItems: 'center', justifyContent: 'center' },
  thread: { width: 52, height: 22 },
  pressed: { opacity: 0.72 },
  button: { minHeight: Sizes.control, borderRadius: Radii.lg, paddingHorizontal: Spacing.xl, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm },
  wait: { paddingHorizontal: Spacing.lg, gap: Spacing.md },
  fill: { flex: 1 },
  held: { opacity: 0.88, transform: [{ scale: 0.985 }] },
});
