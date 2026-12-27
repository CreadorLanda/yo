import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { AccessibilityInfo, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useCallback, useEffect, useRef, useState } from 'react';

import { PrimaryButton } from '@/components/ui/primary-button';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import {
  PIN_KEY_ROWS,
  PIN_MAX_LENGTH,
  PIN_MIN_LENGTH,
  PIN_ZERO_KEY,
  appendPinDigit,
  canSubmitPin,
  pinDotCount,
  removePinDigit,
  type PinKey,
} from '@/data/pin-pad-policy';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * Light tap feedback, where the platform offers it. Guarded: haptics are a
 * nicety here, never a reason the pad stops answering keys (web, simulators,
 * permission-less builds all land here).
 */
function lightTapHaptic() {
  try {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  } catch {
    /* no haptics on this platform — the tap still lands */
  }
}

function errorHaptic() {
  try {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  } catch {
    /* silent */
  }
}

export type PinPadProps = {
  /** Always says which PIN this is: account PIN vs app-lock code. */
  /** Empty where the page already says it. */
  title: string;
  subtitle?: string;
  /**
   * Called when entry is complete. Throw (or set `error`) to keep the pad
   * here with the entry cleared and the dots shaken; resolve to move on.
   */
  onSubmit: (pin: string) => void | Promise<void>;
  onCancel?: () => void;
  onForgot?: () => void;
  /** Shown under the dots; a fresh non-empty value clears entry and shakes. */
  error?: string | null;
  /** Minimum digits before submit is offered. Default 6 (account PIN). */
  minLength?: number;
  /** Entry ceiling. Default 12. */
  maxLength?: number;
  /**
   * Fixed-length mode: this many dots, auto-submit at that length, no
   * confirm button. Omit for variable-length PINs (6+), where a confirm
   * button appears once the minimum is reached.
   */
  expectedLength?: number;
  /** Renders the biometric key in the empty slot left of 0. */
  onBiometric?: () => void;
  /** While a submit is in flight, keys do not answer. */
  busy?: boolean;
};

const KEY_SIZE = 72;
const KEY_LEAST = 52;

export function PinPad({
  title,
  subtitle,
  onSubmit,
  onCancel,
  onForgot,
  error,
  minLength = PIN_MIN_LENGTH,
  maxLength = PIN_MAX_LENGTH,
  expectedLength,
  onBiometric,
  busy = false,
}: PinPadProps) {
  const { colors } = useTheme();
  const [pin, setPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const shakeX = useSharedValue(0);
  const lastError = useRef<string | null>(null);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => {
        if (alive) setReduceMotion(on);
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shakeX.value }] }));

  const shake = useCallback(() => {
    errorHaptic();
    if (reduceMotion) {
      shakeX.value = 0;
      return;
    }
    shakeX.value = withSequence(
      withTiming(-12, { duration: 45 }),
      withTiming(12, { duration: 70 }),
      withTiming(-8, { duration: 70 }),
      withTiming(8, { duration: 70 }),
      withTiming(0, { duration: 60 }),
    );
  }, [reduceMotion, shakeX]);

  // A new error from the parent empties the dots and shakes them — the same
  // answer a wrong app-lock code gives, so the two PINs feel like one pad.
  useEffect(() => {
    if (error && error !== lastError.current) {
      lastError.current = error;
      setPin('');
      shake();
    } else if (!error) {
      lastError.current = null;
    }
  }, [error, shake]);

  const disabled = busy || submitting;

  const submit = useCallback(
    async (value: string) => {
      if (disabled || !canSubmitPin(value, expectedLength ?? minLength)) return;
      setSubmitting(true);
      try {
        await onSubmit(value);
        // Success usually navigates away; clear anyway so a pad that stays
        // mounted never sits on a full PIN.
        setPin('');
      } catch {
        setPin('');
        shake();
      } finally {
        setSubmitting(false);
      }
    },
    [disabled, expectedLength, minLength, onSubmit, shake],
  );

  const pressDigit = useCallback(
    (digit: string) => {
      if (disabled) return;
      lightTapHaptic();
      setPin((current) => {
        const next = appendPinDigit(current, digit, expectedLength ?? maxLength);
        if (next !== current && expectedLength != null && next.length >= expectedLength) {
          // Auto-submit outside the updater: setState inside setState is the
          // one ordering guarantee React does not give back.
          queueMicrotask(() => void submit(next));
        }
        return next;
      });
    },
    [disabled, expectedLength, maxLength, submit],
  );

  const pressDelete = useCallback(() => {
    if (disabled) return;
    lightTapHaptic();
    setPin(removePinDigit);
  }, [disabled]);

  const dots = pinDotCount(pin.length, expectedLength, minLength);
  const manualSubmit = expectedLength == null;

  // On a short screen the keys give way, so that what follows them is seen without scrolling. Never below a good target.
  const { height } = useWindowDimensions();
  const size = Math.round(Math.min(KEY_SIZE, Math.max(KEY_LEAST, height * 0.073)));
  const keySize = { width: size, height: size };
  const between = { gap: size < KEY_SIZE ? Spacing.sm : Spacing.md };

  const renderKey = (key: PinKey) => (
    <Pressable
      key={key.digit}
      onPress={() => pressDigit(key.digit)}
      disabled={disabled}
      style={({ pressed }) => [
        styles.key,
        keySize,
        { backgroundColor: pressed ? colors.surfaceMuted : colors.surface, borderColor: colors.border },
        pressed && styles.keyPressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={key.letters ? `${key.digit}, ${key.letters}` : key.digit}
      accessibilityState={{ disabled }}
    >
      <Text style={[styles.keyDigit, { color: colors.text }]}>{key.digit}</Text>
      {key.letters ? (
        <Text style={[styles.keyLetters, { color: colors.textMuted }]}>{key.letters}</Text>
      ) : null}
    </Pressable>
  );

  return (
    <View style={styles.wrap}>
      {title ? (
        <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      {subtitle ? (
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{subtitle}</Text>
      ) : null}

      <Animated.View
        style={[styles.dotsRow, shakeStyle]}
        accessibilityLabel={t('pin_pad.progress', { entered: pin.length, total: dots })}
      >
        {Array.from({ length: dots }, (_, i) => (
          <PinDot key={i} filled={i < pin.length} error={!!error} reduceMotion={reduceMotion} />
        ))}
      </Animated.View>

      {error ? (
        <Text
          style={[styles.error, { color: colors.danger }]}
          accessibilityLiveRegion="assertive"
        >
          {error}
        </Text>
      ) : null}

      <View style={[styles.pad, between]}>
        {PIN_KEY_ROWS.map((row, i) => (
          <View key={i} style={styles.keyRow}>
            {row.map(renderKey)}
          </View>
        ))}
        <View style={styles.keyRow}>
          {onBiometric ? (
            <Pressable
              onPress={onBiometric}
              disabled={disabled}
              style={({ pressed }) => [
                styles.key,
                keySize,
                styles.keyGhost,
                pressed && { backgroundColor: colors.surfaceMuted },
              ]}
              accessibilityRole="button"
              accessibilityLabel={t('pin_pad.biometric_key')}
              accessibilityState={{ disabled }}
            >
              <Ionicons name="finger-print-outline" size={28} color={colors.textSecondary} />
            </Pressable>
          ) : (
            <View style={[styles.key, keySize, styles.keyGhost]} />
          )}
          {renderKey(PIN_ZERO_KEY)}
          <Pressable
            onPress={pressDelete}
            disabled={disabled || pin.length === 0}
            style={({ pressed }) => [
              styles.key,
              keySize,
              styles.keyGhost,
              pressed && { backgroundColor: colors.surfaceMuted },
            ]}
            accessibilityRole="button"
            accessibilityLabel={t('pin_pad.delete_key')}
            accessibilityState={{ disabled: disabled || pin.length === 0 }}
          >
            <Ionicons name="backspace-outline" size={28} color={colors.textSecondary} />
          </Pressable>
        </View>
      </View>

      {manualSubmit ? (
        <PrimaryButton
          label={t('pin_pad.continue')}
          onPress={() => void submit(pin)}
          disabled={!canSubmitPin(pin, minLength) || disabled}
          loading={submitting}
        />
      ) : null}

      {onForgot || onCancel ? (
        <View style={styles.footerLinks}>
          {onForgot ? (
            <Pressable onPress={onForgot} hitSlop={12} style={styles.footerLink}>
              <Text style={[styles.footerLinkText, { color: colors.primary }]}>
                {t('pin_pad.forgot')}
              </Text>
            </Pressable>
          ) : (
            <View style={styles.footerLink} />
          )}
          {onCancel ? (
            <Pressable onPress={onCancel} hitSlop={12} style={styles.footerLink}>
              <Text style={[styles.footerLinkText, { color: colors.textSecondary }]}>
                {t('pin_pad.cancel')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function PinDot({
  filled,
  error,
  reduceMotion,
}: {
  filled: boolean;
  error: boolean;
  reduceMotion: boolean;
}) {
  const { colors } = useTheme();
  const scale = useSharedValue(filled ? 1 : 0.7);
  const wasFilled = useRef(filled);

  useEffect(() => {
    if (!filled) {
      scale.value = reduceMotion ? 0.7 : withTiming(0.7, { duration: 90 });
    } else if (!wasFilled.current) {
      scale.value = reduceMotion ? 1 : withSpring(1, { damping: 12, stiffness: 400 });
    }
    wasFilled.current = filled;
  }, [filled, reduceMotion, scale]);

  const dotStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View
      style={[
        styles.dot,
        dotStyle,
        {
          borderColor: error ? colors.danger : filled ? colors.primary : colors.border,
          backgroundColor: filled ? (error ? colors.danger : colors.primary) : 'transparent',
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'stretch', gap: Spacing.md, width: '100%' },
  title: { ...Typography.h2, textAlign: 'center' },
  subtitle: { ...Typography.caption, textAlign: 'center' },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
    minHeight: 32,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
  },
  error: { ...Typography.caption, textAlign: 'center', minHeight: 18 },
  pad: { alignItems: 'center', paddingVertical: Spacing.sm },
  keyRow: { flexDirection: 'row', gap: Spacing.xl },
  key: {
    minWidth: Sizes.hitTarget,
    minHeight: Sizes.hitTarget,
    borderRadius: Radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyGhost: { backgroundColor: 'transparent', borderColor: 'transparent' },
  keyPressed: { transform: [{ scale: 0.96 }] },
  keyDigit: { ...Typography.h1, lineHeight: 30 },
  keyLetters: {
    ...Typography.micro,
    fontSize: 9,
    lineHeight: 11,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  footerLinks: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: Sizes.hitTarget,
    alignItems: 'center',
  },
  footerLink: { minHeight: Sizes.hitTarget, justifyContent: 'center', paddingHorizontal: Spacing.sm },
  footerLinkText: { ...Typography.bodyStrong },
});
