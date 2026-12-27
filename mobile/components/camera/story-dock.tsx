import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

export type DockTool = {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  /** Something of this tool is on the story. */
  used?: boolean;
  onPress: () => void;
};

/**
 * The tools of the story editor, all in one row above the share bar. Opening
 * one puts its choices in the same place (`ToolPanel`), so there is a single
 * spot to look at and the story itself stays clear.
 */
export function ToolRow({ tools }: { tools: DockTool[] }) {
  const { colors } = useTheme();
  return (
    <Animated.View entering={FadeIn.duration(160)}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
        contentContainerStyle={styles.row}
      >
        {tools.map((tool) => (
          <Pressable
            key={tool.id}
            onPress={() => {
              Haptics.selectionAsync();
              tool.onPress();
            }}
            accessibilityRole="button"
            testID={`story-tool-${tool.id}`}
            accessibilityLabel={tool.label}
            accessibilityState={{ selected: !!tool.used }}
            style={({ pressed }) => [styles.tool, pressed && styles.pressed]}
          >
            <View style={[styles.disc, tool.used && { backgroundColor: colors.primary, borderColor: 'transparent' }]}>
              <Ionicons name={tool.icon} size={21} color={tool.used ? colors.onPrimary : CameraColors.onStage} />
            </View>
            <Text style={styles.label} numberOfLines={1}>
              {tool.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </Animated.View>
  );
}

/** One open tool: its name, what it needs beside it, "done", and its choices. */
export function ToolPanel({
  title,
  actions,
  onDone,
  children,
}: {
  title: string;
  actions?: ReactNode;
  onDone: () => void;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Animated.View entering={FadeIn.duration(160)} style={styles.panel}>
      <View style={styles.head}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {actions}
        <Pressable
          onPress={onDone}
          accessibilityRole="button"
          hitSlop={6}
          style={({ pressed }) => [styles.done, { backgroundColor: colors.primary }, pressed && styles.pressed]}
        >
          <Text style={[styles.doneLabel, { color: colors.onPrimary }]}>{t('common.done')}</Text>
        </Pressable>
      </View>
      {children}
    </Animated.View>
  );
}

/** A row of choices inside a panel, scrolling when it is longer than the screen. */
export function ChoiceRow({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="always"
      contentContainerStyle={styles.choices}
    >
      {children}
    </ScrollView>
  );
}

/** A choice with words, and an icon before them. */
export function Chip({
  icon,
  label,
  on,
  disabled,
  onPress,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  label: string;
  on?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const ink = on ? colors.onPrimary : CameraColors.onStage;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected: !!on, disabled: !!disabled }}
      style={({ pressed }) => [
        styles.chip,
        on && { backgroundColor: colors.primary, borderColor: 'transparent' },
        disabled && styles.off,
        pressed && styles.pressed,
      ]}
    >
      {icon ? <Ionicons name={icon} size={17} color={ink} /> : null}
      <Text style={[styles.chipLabel, { color: ink }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/** A colour to choose, with the theme's ring around the chosen one. */
export function ColorDot({ color, on, label, onPress }: { color: string; on: boolean; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      hitSlop={4}
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      style={[styles.ring, on && { borderColor: colors.primary }]}
    >
      <View style={[styles.dot, { backgroundColor: color }]} />
    </Pressable>
  );
}

/** A round button beside a panel's title. */
export function PanelAction({
  icon,
  label,
  on,
  disabled,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  on?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!on, disabled: !!disabled }}
      style={({ pressed }) => [
        styles.action,
        on && { backgroundColor: colors.primary, borderColor: 'transparent' },
        disabled && styles.off,
        pressed && styles.pressed,
      ]}
    >
      <Ionicons name={icon} size={18} color={on ? colors.onPrimary : CameraColors.onStage} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexGrow: 1, justifyContent: 'center', gap: Spacing.xs, paddingHorizontal: Spacing.md, paddingTop: Spacing.md },
  tool: { width: 66, alignItems: 'center', gap: Spacing.xs },
  disc: {
    width: 46,
    height: 46,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: CameraColors.control,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: CameraColors.hairline,
  },
  label: { ...Typography.micro, color: CameraColors.onStage, fontWeight: '600' },
  panel: { paddingTop: Spacing.md, gap: Spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.lg },
  title: { ...Typography.bodyStrong, color: CameraColors.onStage, flex: 1 },
  done: { height: 36, paddingHorizontal: Spacing.lg, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  doneLabel: { ...Typography.callout, fontWeight: '700' },
  choices: { flexGrow: 1, alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.lg },
  chip: {
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.pill,
    backgroundColor: CameraColors.control,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: CameraColors.hairline,
  },
  chipLabel: { ...Typography.callout, fontWeight: '600' },
  ring: { padding: 3, borderRadius: Radii.pill, borderWidth: 2, borderColor: 'transparent' },
  dot: { width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: CameraColors.onStageFaint },
  action: {
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: CameraColors.control,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: CameraColors.hairline,
  },
  pressed: { opacity: 0.7 },
  off: { opacity: 0.4 },
});
