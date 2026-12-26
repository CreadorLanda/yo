import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeOut, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TableButton } from '@/components/play/bits';
import { Floating, PlaceGround, useTable, useTableStyles } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import type { TableColors } from '@/data/play-theme';
import { t } from '@/i18n';

import { BallButton } from './ball-picker';
import type { Callout } from './callout';

/**
 * Everything around the lane that practice and a match have in common: the
 * theme's own ground, whose turn it is at the top, the score at the bottom, and
 * nothing over the lane but what a ball did.
 */
export function BowlingStage({
  lane,
  title,
  aside,
  top,
  callout,
  card,
  footer,
}: {
  lane: ReactNode;
  /** Whose turn it is, or the name of the game. */
  title?: string;
  /** Right of the title. */
  aside?: ReactNode;
  /** Who is playing. */
  top?: ReactNode;
  callout?: Callout | null;
  /** A panel at the bottom, instead of play. */
  card?: ReactNode;
  footer?: ReactNode;
}) {
  const styles = useTableStyles(make);
  const c = useTable();
  return (
    <View style={styles.root}>
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      <PlaceGround />
      {lane}
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']} pointerEvents="box-none">
        <View style={styles.top} pointerEvents="box-none">
          <View style={styles.header} pointerEvents="box-none">
            <StageIcon name="close" label={t('common.close')} onPress={() => router.back()} />
            <Text style={styles.title} numberOfLines={1} accessibilityLiveRegion="polite">
              {title ?? t('bowling.title')}
            </Text>
            {aside}
            {lane ? <BallButton /> : null}
          </View>
          {top}
        </View>

        {callout ? (
          <Animated.View key={callout.text} entering={ZoomIn.duration(180)} exiting={FadeOut.duration(160)} style={styles.said} pointerEvents="none">
            <Text style={[styles.callout, callout.gold && styles.gold]}>{callout.text}</Text>
          </Animated.View>
        ) : null}

        <View style={styles.bottom} pointerEvents="box-none">
          {footer}
          {card ? <Floating style={styles.card}>{card}</Floating> : null}
        </View>
      </SafeAreaView>
    </View>
  );
}

/** A round button of the header. */
export function StageIcon({ name, label, onPress, on }: { name: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; /** For one that is on or off. */ on?: boolean }) {
  const styles = useTableStyles(make);
  const c = useTable();
  return (
    <Pressable onPress={onPress} hitSlop={4} style={({ pressed }) => [styles.close, on && { backgroundColor: c.gold }, pressed && styles.pressed]} accessibilityRole={on === undefined ? 'button' : 'switch'} aria-checked={on} accessibilityLabel={label}>
      <Ionicons name={name} size={22} color={on ? c.goldInk : c.text} />
    </Pressable>
  );
}

export function StageButton({ label, onPress, main, disabled }: { label: string; onPress: () => void; main?: boolean; disabled?: boolean }) {
  return <TableButton label={label} onPress={onPress} tone={main ? 'main' : 'quiet'} disabled={disabled} />;
}

export function StageTitle({ children }: { children: ReactNode }) {
  return <Text style={useTableStyles(make).headline}>{children}</Text>;
}

export function StageHint({ children }: { children: ReactNode }) {
  return <Text style={useTableStyles(make).hint}>{children}</Text>;
}

/** How to throw, where the score will be: there is none before the first ball. */
export function StageHow() {
  const styles = useTableStyles(make);
  return (
    <View style={styles.how}>
      <Text style={styles.howText}>{t('bowling.hint')}</Text>
    </View>
  );
}

const make = (c: TableColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: c.ground },
  safe: { flex: 1, justifyContent: 'space-between' },
  top: { paddingHorizontal: Spacing.md, gap: Spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, height: Sizes.control },
  close: { width: 40, height: 40, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: c.pane },
  pressed: { opacity: 0.7 },
  title: { ...Typography.h3, color: c.text, flex: 1 },
  // On the panel, between its dots and the pins.
  said: { position: 'absolute', top: '41%', left: 0, right: 0, alignItems: 'center' },
  callout: {
    ...Typography.h1,
    color: c.text,
    backgroundColor: c.sheet,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.xl,
    overflow: 'hidden',
  },
  gold: { color: c.goldInk, backgroundColor: c.gold },
  bottom: { padding: Spacing.md, gap: Spacing.sm },
  card: { padding: Spacing.xl, gap: Spacing.md },
  headline: { ...Typography.h1, color: c.text, textAlign: 'center' },
  hint: { ...Typography.callout, color: c.text, textAlign: 'center' },
  how: { minHeight: 52, justifyContent: 'center', paddingHorizontal: Spacing.lg, paddingVertical: Spacing.xs, borderRadius: Radii.xl, backgroundColor: c.sheet },
  howText: { ...Typography.label, color: c.text, textAlign: 'center' },
});
