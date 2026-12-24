import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DRAG_AWAY, Modal } from '@/components/ui/keyboard-away';
import { SheetGlass } from '@/components/ui/sheet-glass';
import { Text, TextInput } from '@/components/ui/text';
import { Palette, Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import {
  dialogParts,
  dialogShape,
  dismissDialog,
  fitsSideBySide,
  takeRefusal,
  useDialog,
  type DialogButton,
  type DialogRequest,
} from '@/data/dialog-store';
import { withAlpha } from '@/data/theme-model';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** Card width on a phone and up; past `WIDE` a list of choices is a card too. */
const CARD = 360;
const WIDE = 600;

/**
 * Renders whatever dialog is currently open. Mounted once, at the root.
 *
 * Replaces the native Alert, which ignored the app's theme entirely, could
 * not take a text field on Android, and rendered a different shape on each
 * platform for what is the same question.
 *
 * What it looks like follows from what is asked, never from the caller: a
 * notice or a question is a card in the middle with real buttons, and two or
 * more things to choose from are rows in a sheet under the thumb.
 */
export function DialogHost() {
  const dialog = useDialog();
  if (!dialog) return null;
  const { cancel } = dialogParts(dialog.buttons);
  return (
    <Modal
      visible
      transparent
      animationType="fade"
      // Android's back button is the same answer as Cancel, handler included:
      // a paused story has to resume whichever way the dialog is left.
      onRequestClose={() => press(dialog, cancel)}
    >
      {/* Keyed, so each one starts from its own text and its own entrance. */}
      <Dialog key={dialog.id} dialog={dialog} />
    </Modal>
  );
}

function press(dialog: DialogRequest, b?: DialogButton) {
  dismissDialog(dialog.id);
  // After dismissal, so a handler that opens another dialog is not
  // immediately closed by this one's cleanup.
  b?.onPress?.();
}

function Dialog({ dialog }: { dialog: DialogRequest }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { actions, cancel } = dialogParts(dialog.buttons);
  const initial = dialog.input?.initialValue ?? '';
  const [value, setValue] = useState(initial);
  const choices = dialogShape(dialog) === 'choices';
  const sheet = choices && width < WIDE;
  const enter = useEntrance(sheet);

  // A stray tap outside is Cancel, where there is one: a dialog whose sole
  // action is destructive must not be left by a tap that reads as agreement
  // either way. A list always has a way out, and typed text is never lost.
  const outside = () => {
    if ((cancel || choices) && value === initial) press(dialog, cancel);
  };

  return (
    <View style={styles.fill}>
      <Pressable
        style={[StyleSheet.absoluteFill, styles.scrim]}
        onPress={outside}
        accessible={false}
        importantForAccessibility="no"
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        pointerEvents="box-none"
        style={[styles.fill, sheet ? styles.low : styles.center]}
      >
        <Animated.View
          accessibilityViewIsModal
          accessibilityRole={Platform.OS === 'web' ? undefined : 'alert'}
          style={[
            styles.card,
            { borderColor: colors.border },
            sheet && [styles.sheet, { paddingBottom: insets.bottom + Spacing.lg }],
            enter,
          ]}
        >
          <SheetGlass color={colors.surface} />
          <View style={styles.words}>
            <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
              {dialog.title}
            </Text>
            {dialog.message ? (
              <ScrollView keyboardDismissMode={DRAG_AWAY} keyboardShouldPersistTaps="handled" style={styles.scroll} bounces={false}>
                <Text style={[styles.message, { color: colors.textSecondary }]}>{dialog.message}</Text>
              </ScrollView>
            ) : null}
          </View>
          {dialog.input ? (
            <Prompt dialog={dialog} input={dialog.input} value={value} onChange={setValue} />
          ) : choices ? (
            <Choices dialog={dialog} actions={actions} cancel={cancel} />
          ) : (
            <Buttons
              quiet={actions.length && cancel ? { label: cancel.text, onPress: () => press(dialog, cancel) } : undefined}
              main={mainOf(dialog, actions[0] ?? cancel)}
            />
          )}
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

function mainOf(dialog: DialogRequest, b?: DialogButton): Action {
  return {
    label: b?.text ?? t('common.ok'),
    danger: b?.style === 'destructive',
    onPress: () => press(dialog, b),
  };
}

/**
 * A short settle on top of the Modal's fade. It only moves, never hides: if
 * the animation did not run, the dialog would still be there to answer.
 */
function useEntrance(sheet: boolean) {
  const reduce = useReduceMotion();
  const [at] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduce) return at.setValue(1);
    Animated.timing(at, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [at, reduce]);
  return {
    transform: sheet
      ? [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [36, 0] }) }]
      : [{ scale: at.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }],
  };
}

type Action = { label: string; onPress: () => void; danger?: boolean; busy?: boolean };

/** What to do, filled, and the way out beside it; stacked when words are long. */
function Buttons({ quiet, main }: { quiet?: Action; main: Action }) {
  const { width, fontScale } = useWindowDimensions();
  const inner = Math.min(width - 2 * Spacing.xl, CARD) - 2 * Spacing.xl;
  const each = (inner - Spacing.sm) / 2 - 2 * Spacing.md;
  const row = !!quiet && fitsSideBySide([quiet.label, main.label], each / fontScale);
  return (
    <View style={row ? styles.row : styles.stack}>
      {quiet && row ? <DialogAction {...quiet} quiet grow /> : null}
      <DialogAction {...main} grow={row} />
      {quiet && !row ? <DialogAction {...quiet} quiet /> : null}
    </View>
  );
}

function DialogAction({ label, onPress, danger, busy, quiet, grow }: Action & { quiet?: boolean; grow?: boolean }) {
  const { colors } = useTheme();
  const back = quiet ? withAlpha(colors.text, 0.08) : danger ? Palette.semantic.dangerFill : colors.primary;
  const ink = quiet ? colors.text : danger ? Palette.neutral[0] : colors.onPrimary;
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      style={({ pressed }) => [styles.btn, grow && styles.grow, { backgroundColor: back }, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: !!busy, disabled: !!busy }}
    >
      {busy ? (
        <ActivityIndicator color={ink} />
      ) : (
        <Text style={[styles.btnText, { color: ink }]} numberOfLines={2}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

function Choices({ dialog, actions, cancel }: { dialog: DialogRequest; actions: DialogButton[]; cancel?: DialogButton }) {
  const { colors, isDark } = useTheme();
  const marked = actions.some((b) => b.selected);
  return (
    <>
      <ScrollView
        keyboardDismissMode={DRAG_AWAY}
        keyboardShouldPersistTaps="handled"
        bounces={false}
        style={[styles.list, { backgroundColor: withAlpha(colors.text, 0.06) }]}
      >
        {actions.map((b, i) => (
          <Pressable
            key={`${i}-${b.text}`}
            onPress={() => press(dialog, b)}
            style={({ pressed }) => [
              styles.choice,
              i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: withAlpha(colors.text, 0.14) },
              pressed && { backgroundColor: withAlpha(colors.text, 0.08) },
            ]}
            accessibilityRole={marked ? 'radio' : 'button'}
            accessibilityState={marked ? { checked: !!b.selected } : undefined}
          >
            <Text
              style={[
                b.selected ? styles.choiceOn : styles.choiceText,
                { color: b.style === 'destructive' ? (isDark ? colors.danger : Palette.semantic.dangerFill) : colors.text },
              ]}
            >
              {b.text}
            </Text>
            {b.selected ? <Ionicons name="checkmark" size={20} color={colors.primary} /> : null}
          </Pressable>
        ))}
      </ScrollView>
      <DialogAction quiet label={cancel?.text ?? t('common.cancel')} onPress={() => press(dialog, cancel)} />
    </>
  );
}

function Prompt({
  dialog,
  input,
  value,
  onChange,
}: {
  dialog: DialogRequest;
  input: NonNullable<DialogRequest['input']>;
  value: string;
  onChange: (v: string) => void;
}) {
  const { colors, isDark } = useTheme();
  const [busy, setBusy] = useState(false);
  const [focused, setFocused] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { actions, cancel } = dialogParts(dialog.buttons);
  const extra = actions[0];
  const danger = isDark ? colors.danger : Palette.semantic.dangerFill;
  // State is a render behind a fast second tap.
  const sending = useRef(false);

  const submit = async () => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError(null);
    const ok = await Promise.resolve()
      .then(() => input.onSubmit(value))
      .catch(() => false);
    sending.current = false;
    if (ok !== false) return dismissDialog(dialog.id);
    setBusy(false);
    // The reason the caller gave, or at least that it did not go through.
    setError(takeRefusal(dialog.id) ?? t('common.check_and_retry'));
  };

  return (
    <>
      <View style={styles.fieldWrap}>
        <View
          style={[
            styles.field,
            { backgroundColor: withAlpha(colors.text, 0.06), borderColor: withAlpha(colors.text, 0.2) },
            focused && { borderColor: colors.primary },
            !!error && { borderColor: danger },
          ]}
        >
          <TextInput
            value={value}
            onChangeText={(v) => {
              onChange(v);
              setError(null);
            }}
            autoFocus
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            secureTextEntry={input.secure}
            multiline={input.multiline}
            keyboardType={input.keyboard === 'number-pad' ? 'number-pad' : 'default'}
            textAlignVertical={input.multiline ? 'top' : 'center'}
            placeholder={input.placeholder}
            placeholderTextColor={colors.textMuted}
            onSubmitEditing={input.multiline ? undefined : () => void submit()}
            style={[
              styles.input,
              input.multiline && styles.tall,
              input.secure && styles.secure,
              { color: colors.text },
              // The frame already shows the focus; the browser would add its own.
              Platform.OS === 'web' && ({ outlineStyle: 'none' } as object),
            ]}
            accessibilityLabel={dialog.title}
          />
        </View>
        {error ? (
          <Text style={[styles.error, { color: danger }]} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        {extra ? (
          <Pressable
            onPress={() => press(dialog, extra)}
            disabled={busy}
            style={({ pressed }) => [styles.extra, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Text style={[styles.btnText, { color: extra.style === 'destructive' ? danger : colors.primary }]}>
              {extra.text}
            </Text>
          </Pressable>
        ) : null}
      </View>
      <Buttons
        quiet={{ label: cancel?.text ?? t('common.cancel'), onPress: () => press(dialog, cancel) }}
        main={{ label: input.submitLabel ?? t('common.ok'), onPress: () => void submit(), busy }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scrim: { backgroundColor: 'rgba(0,0,0,0.5)' },
  center: { alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  low: { justifyContent: 'flex-end' },
  card: {
    width: '100%',
    maxWidth: CARD,
    maxHeight: '88%',
    borderRadius: Radii.xxl,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.xl,
    gap: Spacing.xl,
    overflow: 'hidden',
  },
  sheet: {
    maxWidth: '100%',
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderBottomWidth: 0,
    paddingHorizontal: Spacing.lg,
    gap: Spacing.lg,
  },
  words: { gap: Spacing.sm, flexShrink: 1, paddingHorizontal: Spacing.xs },
  title: { ...Typography.h2 },
  message: { ...Typography.body },
  scroll: { flexGrow: 0, flexShrink: 1 },
  row: { flexDirection: 'row', gap: Spacing.sm },
  stack: { gap: Spacing.sm },
  btn: {
    minHeight: Sizes.control,
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grow: { flex: 1 },
  pressed: { opacity: 0.8 },
  btnText: { ...Typography.bodyStrong, textAlign: 'center' },
  list: { flexGrow: 0, flexShrink: 1, borderRadius: Radii.xl },
  choice: {
    minHeight: Sizes.control,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  choiceText: { ...Typography.body, flex: 1 },
  choiceOn: { ...Typography.bodyStrong, flex: 1 },
  fieldWrap: { gap: Spacing.sm },
  field: { borderRadius: Radii.lg, borderWidth: 1.5 },
  input: {
    ...Typography.body,
    minHeight: Sizes.control - 3,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  tall: { minHeight: 120, maxHeight: 220 },
  secure: { textAlign: 'center', letterSpacing: 6 },
  error: { ...Typography.caption, paddingHorizontal: Spacing.xs },
  extra: { alignSelf: 'flex-start', minHeight: Sizes.hitTarget, justifyContent: 'center', paddingHorizontal: Spacing.xs },
});
