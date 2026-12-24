import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { BowlingColors, Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { CLOTHS } from '@/data/bowling/scene';
import { saveBowling, useBowlingPrefs } from '@/data/bowling/store';
import { t } from '@/i18n';

/** Everything around the lane that practice and a match have in common. */
export function BowlingStage({
  lane,
  aside,
  top,
  callout,
  card,
  footer,
}: {
  lane: ReactNode;
  /** Right of the title. */
  aside?: ReactNode;
  /** Score sheet and standings. */
  top?: ReactNode;
  callout?: string | null;
  /** A panel in the middle, instead of play. */
  card?: ReactNode;
  footer?: ReactNode;
}) {
  const { cloth } = useBowlingPrefs();
  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      {lane}
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']} pointerEvents="box-none">
        <View style={styles.top} pointerEvents="box-none">
          <View style={styles.header} pointerEvents="box-none">
            <Pressable
              onPress={() => router.back()}
              style={styles.close}
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
            >
              <Ionicons name="close" size={24} color={BowlingColors.onStage} />
            </Pressable>
            <Text style={styles.title}>{t('bowling.title')}</Text>
            {aside}
          </View>
          {top}
        </View>

        {callout ? (
          <View style={styles.center} pointerEvents="none">
            <Text style={styles.callout}>{callout}</Text>
          </View>
        ) : null}
        {card ? (
          <View style={styles.center} pointerEvents="box-none">
            <View style={styles.card}>{card}</View>
          </View>
        ) : null}

        <View style={styles.bottom} pointerEvents="box-none">
          {footer}
          <View style={styles.cloths} accessibilityRole="radiogroup" accessibilityLabel={t('bowling.cloth')}>
            {CLOTHS.map((name) => {
              const on = name === cloth;
              return (
                <Pressable
                  key={name}
                  onPress={() => saveBowling({ cloth: name })}
                  style={[styles.chip, on && styles.chipOn]}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                >
                  <View style={styles.swatch}>
                    {BowlingColors.cloths[name].map((color) => (
                      <View key={color} style={[styles.thread, { backgroundColor: color }]} />
                    ))}
                  </View>
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>{t(`bowling.${name}`)}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

export function StageButton({
  label,
  onPress,
  main,
  disabled,
}: {
  label: string;
  onPress: () => void;
  main?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.button, main && styles.buttonMain, (pressed || disabled) && styles.dim]}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
    >
      <Text style={[styles.buttonText, main && styles.buttonMainText]}>{label}</Text>
    </Pressable>
  );
}

export function StageTitle({ children }: { children: ReactNode }) {
  return <Text style={styles.headline}>{children}</Text>;
}

export function StageHint({ children }: { children: ReactNode }) {
  return <Text style={styles.hint}>{children}</Text>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BowlingColors.stage },
  safe: { flex: 1, justifyContent: 'space-between' },
  top: { paddingHorizontal: Spacing.md, gap: Spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', height: Sizes.control },
  close: { width: Sizes.hitTarget, height: Sizes.hitTarget, justifyContent: 'center' },
  title: { ...Typography.h3, color: BowlingColors.onStage, flex: 1 },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  callout: {
    ...Typography.display,
    color: BowlingColors.onActive,
    backgroundColor: BowlingColors.panelActive,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.md,
    overflow: 'hidden',
  },
  card: {
    alignSelf: 'stretch',
    padding: Spacing.xl,
    gap: Spacing.md,
    borderRadius: Radii.xl,
    backgroundColor: BowlingColors.stage,
  },
  headline: { ...Typography.display, color: BowlingColors.onStage, textAlign: 'center' },
  hint: { ...Typography.callout, color: BowlingColors.onStage, textAlign: 'center' },
  button: {
    minHeight: Sizes.control,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: BowlingColors.hairline,
    backgroundColor: BowlingColors.panel,
  },
  buttonMain: { backgroundColor: BowlingColors.panelActive, borderColor: BowlingColors.panelActive },
  buttonText: { ...Typography.bodyStrong, color: BowlingColors.onStage },
  buttonMainText: { color: BowlingColors.onActive },
  dim: { opacity: 0.6 },
  bottom: { padding: Spacing.md, gap: Spacing.md },
  cloths: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: Sizes.hitTarget,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.md,
    backgroundColor: BowlingColors.panel,
  },
  chipOn: { backgroundColor: BowlingColors.panelActive },
  chipText: { ...Typography.label, color: BowlingColors.onStage },
  chipTextOn: { color: BowlingColors.onActive },
  swatch: { width: 16, height: 16, borderRadius: Radii.sm, overflow: 'hidden' },
  thread: { flex: 1 },
});
