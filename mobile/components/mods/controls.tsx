import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, View, type LayoutChangeEvent, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';

import { usePlace } from '@/components/mods/place';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import type { Props } from '@/data/mods/nodes';
import { withAlpha } from '@/data/theme-model';
import { useStableCallback } from '@/hooks/use-stable-callback';
import { useTheme } from '@/hooks/use-theme';

type Piece = { id: number; props: Props; style: ViewStyle };

/** An icon by its name, or nothing when this app does not have it. */
export const glyph = (name: unknown): keyof typeof Ionicons.glyphMap | null => (typeof name === 'string' && name in Ionicons.glyphMap ? (name as keyof typeof Ionicons.glyphMap) : null);

export function ModButton({ id, props, style }: Piece) {
  const { colors } = useTheme();
  const { view } = usePlace();
  const kind = (props.kind as string | undefined) ?? 'plain';
  const busy = props.busy === true;
  const off = props.disabled === true || busy || !props.onPress;
  const icon = glyph(props.icon);
  const ink = { main: colors.onPrimary, plain: colors.text, quiet: colors.primary, danger: colors.danger }[kind] ?? colors.text;
  const label = String(props.label ?? '');
  return (
    <Pressable
      onPress={() => view.touch(id, 'onPress')}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off, busy }}
      style={({ pressed }) => [
        styles.button,
        kind === 'main' ? { backgroundColor: colors.primary } : kind === 'quiet' ? null : { backgroundColor: kind === 'danger' ? withAlpha(colors.danger, 0.12) : colors.surfaceMuted },
        pressed && styles.pressed,
        off && !busy && styles.off,
        style,
      ]}
    >
      {busy ? <ActivityIndicator color={ink} size="small" /> : icon ? <Ionicons name={icon} size={20} color={ink} /> : null}
      {label ? (
        <Text style={[Typography.bodyStrong, { color: ink }]} numberOfLines={2}>
          {label}
        </Text>
      ) : null}
    </Pressable>
  );
}

const KEYBOARDS = { text: 'default', number: 'number-pad', decimal: 'decimal-pad', phone: 'phone-pad', email: 'email-address' } as const;

export function ModInput({ id, props, style }: Piece) {
  const { colors } = useTheme();
  const { view } = usePlace();
  const [focused, setFocused] = useState(false);
  const held = props.value as string | undefined;
  const [own, setOwn] = useState(() => held ?? (props.start as string | undefined) ?? '');
  // The words go to the script and come back a moment later. What is shown meanwhile is what was
  // written, or a quick hand would lose letters; when the script answers something else, that wins.
  const sent = useRef(held);
  const [was, setWas] = useState(held);
  if (held !== was) {
    setWas(held);
    if (held !== undefined && held !== sent.current) setOwn(held);
  }
  const lines = (props.lines as number | undefined) ?? 1;
  const kind = (props.kind as keyof typeof KEYBOARDS | undefined) ?? 'text';
  const error = props.error as string | undefined;
  return (
    <View style={[styles.field, style]}>
      {props.label ? <Text style={[Typography.label, { color: colors.textSecondary }]}>{String(props.label)}</Text> : null}
      <TextInput
        value={own}
        onChangeText={(t) => {
          sent.current = t;
          setOwn(t);
          view.touch(id, 'onChange', t);
        }}
        onSubmitEditing={(e) => view.touch(id, 'onSubmit', e.nativeEvent.text)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={props.placeholder as string | undefined}
        placeholderTextColor={colors.textMuted}
        accessibilityLabel={(props.label ?? props.placeholder) as string | undefined}
        editable={props.disabled !== true}
        multiline={lines > 1}
        numberOfLines={lines > 1 ? lines : undefined}
        maxLength={props.max as number | undefined}
        autoFocus={props.autoFocus === true}
        keyboardType={KEYBOARDS[kind]}
        autoCapitalize={kind === 'email' ? 'none' : undefined}
        returnKeyType={props.onSubmit ? 'done' : undefined}
        style={[
          styles.input,
          { color: colors.text, backgroundColor: colors.surfaceMuted, borderColor: error ? colors.danger : focused ? colors.primary : 'transparent' },
          lines > 1 && { minHeight: 22 * lines + Spacing.md * 2, textAlignVertical: 'top' },
        ]}
      />
      {error ? (
        <Text style={[Typography.caption, { color: colors.danger }]} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export function ModSwitch({ id, props }: Omit<Piece, 'style'>) {
  const { colors } = useTheme();
  const { view } = usePlace();
  const value = props.value === true;
  const off = props.disabled === true;
  const toggle = () => {
    void Haptics.selectionAsync().catch(() => {});
    view.touch(id, 'onChange', !value);
  };
  const it = (
    <Switch
      value={value}
      onValueChange={toggle}
      disabled={off}
      trackColor={{ false: colors.border, true: colors.primary }}
      thumbColor="#FFFFFF"
      accessibilityLabel={props.label as string | undefined}
    />
  );
  if (!props.label) return it;
  return (
    <Pressable onPress={toggle} disabled={off} style={[styles.switch, off && styles.off]} accessible={false}>
      <View style={styles.words}>
        <Text style={[Typography.body, { color: colors.text }]}>{String(props.label)}</Text>
        {props.hint ? <Text style={[Typography.caption, { color: colors.textSecondary }]}>{String(props.hint)}</Text> : null}
      </View>
      {it}
    </Pressable>
  );
}

const THUMB = 26;
export function ModSlider({ id, props, style }: Piece) {
  const { colors } = useTheme();
  const { view } = usePlace();
  const least = (props.min as number | undefined) ?? 0;
  const most = Math.max(least + 1e-6, (props.max as number | undefined) ?? 1);
  const step = (props.step as number | undefined) || 0;
  const held = Math.min(most, Math.max(least, (props.value as number | undefined) ?? least));
  const [width, setWidth] = useState(0);
  const [pulled, setPulled] = useState<number | null>(null);
  const value = pulled ?? held;
  const last = useRef(held);
  const off = props.disabled === true;

  const at = (x: number) => {
    const free = least + Math.min(1, Math.max(0, (x - THUMB / 2) / Math.max(1, width - THUMB))) * (most - least);
    const v = step ? Math.min(most, least + Math.round((free - least) / step) * step) : free;
    return Number(v.toPrecision(12));
  };
  const move = useStableCallback((x: number) => {
    const v = at(x);
    setPulled(v);
    if (v === last.current) return;
    last.current = v;
    view.touch(id, 'onChange', v);
  });
  const end = useStableCallback(() => {
    view.touch(id, 'onEnd', last.current);
    setPulled(null);
  });
  const nudge = (by: number) => {
    const v = Math.min(most, Math.max(least, held + by * (step || (most - least) / 10)));
    last.current = v;
    view.touch(id, 'onChange', v);
    view.touch(id, 'onEnd', v);
  };
  const pan = Gesture.Pan()
    .enabled(!off)
    .minDistance(0)
    .activeOffsetX([-2, 2])
    .failOffsetY([-12, 12])
    .onBegin((e) => runOnJS(move)(e.x))
    .onUpdate((e) => runOnJS(move)(e.x))
    .onFinalize(() => runOnJS(end)());
  const share = (value - least) / (most - least);
  return (
    <View style={[styles.field, style]}>
      {props.label ? <Text style={[Typography.label, { color: colors.textSecondary }]}>{String(props.label)}</Text> : null}
      <GestureDetector gesture={pan}>
        <View
          style={[styles.slider, off && styles.off]}
          onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={props.label as string | undefined}
          accessibilityValue={{ min: least, max: most, now: value }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
        >
          <View style={[styles.track, { backgroundColor: colors.border }]}>
            <View style={[styles.track, { width: `${share * 100}%`, backgroundColor: colors.primary }]} />
          </View>
          <View style={[styles.thumb, { left: share * Math.max(0, width - THUMB), borderColor: colors.border }]} />
        </View>
      </GestureDetector>
    </View>
  );
}

export function ModChoice({ id, props, style }: Piece) {
  const { colors } = useTheme();
  const { view } = usePlace();
  const options = (props.options as { value?: string; label?: string; icon?: string }[] | undefined) ?? [];
  return (
    <View style={[styles.field, style]}>
      {props.label ? <Text style={[Typography.label, { color: colors.textSecondary }]}>{String(props.label)}</Text> : null}
      <View style={[styles.choice, { backgroundColor: colors.surfaceMuted }]} accessibilityRole="radiogroup" accessibilityLabel={props.label as string | undefined}>
        {options.map((o, i) => {
          const on = o.value === props.value;
          const icon = glyph(o.icon);
          return (
            <Pressable
              key={o.value ?? i}
              onPress={() => {
                if (on) return;
                void Haptics.selectionAsync().catch(() => {});
                view.touch(id, 'onChange', o.value ?? '');
              }}
              style={[styles.option, on && { backgroundColor: colors.surface }, on && styles.lifted]}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={o.label}
            >
              {icon ? <Ionicons name={icon} size={16} color={on ? colors.primary : colors.textSecondary} /> : null}
              {o.label ? (
                <Text style={[Typography.label, { color: on ? colors.text : colors.textSecondary }]} numberOfLines={1}>
                  {o.label}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: Sizes.hitTarget, borderRadius: Radii.lg, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm },
  pressed: { opacity: 0.7 },
  off: { opacity: 0.45 },
  field: { gap: Spacing.sm, alignSelf: 'stretch' },
  input: { ...Typography.body, minHeight: Sizes.hitTarget, borderRadius: Radii.md, borderWidth: 1.5, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  switch: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: Sizes.hitTarget, alignSelf: 'stretch' },
  words: { flex: 1, gap: Spacing.xxs },
  slider: { height: Sizes.hitTarget, justifyContent: 'center' },
  track: { height: 4, borderRadius: 2 },
  thumb: { position: 'absolute', width: THUMB, height: THUMB, borderRadius: THUMB / 2, backgroundColor: '#FFFFFF', borderWidth: StyleSheet.hairlineWidth, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 3 },
  choice: { flexDirection: 'row', borderRadius: Radii.md, padding: 3, gap: 2 },
  option: { flex: 1, minHeight: 36, borderRadius: Radii.md - 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xs, paddingHorizontal: Spacing.sm },
  lifted: { shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
});
