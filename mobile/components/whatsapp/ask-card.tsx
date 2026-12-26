import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { askState, type AskAnswers, type AskLine, type ImportAsk } from '@/data/whatsapp/ask';
import { FILE_KINDS } from '@/data/whatsapp/kinds';
import { withAlpha } from '@/data/theme-model';
import { getLocale, t } from '@/i18n';

const num = (n: number) => n.toLocaleString(getLocale());
const count = (key: string, n: number) => t(`wa_import.${key}`, { count: n, n: num(n) });
const day = (ms: number) => new Date(ms).toLocaleDateString(getLocale(), { day: 'numeric', month: 'short', year: 'numeric' });
const time = (ms: number) => new Date(ms).toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit' });

export type AskInk = { text: string; soft: string; accent: string; onAccent: string };

/** The few lines of the conversation that were sent to recognise it by. */
export function AskLines({ ask, nameOf, ink }: { ask: ImportAsk; nameOf: (from: AskLine['from']) => string; ink: AskInk }) {
  if (!ask.lines.length) return <Text style={[styles.hint, { color: ink.soft }]}>{t('wa_import.ask_no_lines')}</Text>;
  return (
    <View style={[styles.lines, { borderLeftColor: withAlpha(ink.accent, 0.5) }]}>
      {ask.lines.map((l, i) => {
        const newDay = i === 0 || day(ask.lines[i - 1].at) !== day(l.at);
        return (
          <View key={i} style={styles.line}>
            {newDay ? <Text style={[styles.micro, styles.lineDay, { color: ink.soft }]}>{day(l.at)}</Text> : null}
            <View style={styles.lineHead}>
              <Text style={[styles.micro, styles.lineName, { color: ink.accent }]} numberOfLines={1}>
                {nameOf(l.from)}
              </Text>
              <Text style={[styles.micro, { color: ink.soft }]}>{time(l.at)}</Text>
            </View>
            <Text style={[styles.hint, { color: ink.text }]} numberOfLines={4}>
              {l.text.trim() || t(`wa_import.kind_of_${(FILE_KINDS as readonly string[]).includes(l.kind) ? l.kind : 'media'}`)}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/**
 * "Is this conversation yours?" (#771), as both sides see it: who was asked
 * can look at a piece of it and answer, who asked sees what was said. In a
 * group it asks the admins to authorise it, and everyone else sees where it is.
 */
export function AskCard({
  ask,
  group,
  answers,
  mine,
  asker,
  nameOf,
  ink,
  onAnswer,
  onLongPress,
}: {
  ask: ImportAsk;
  group: boolean;
  answers?: AskAnswers;
  mine: boolean;
  /** Who asks, by name. */
  asker: string;
  nameOf: (from: AskLine['from']) => string;
  ink: AskInk;
  /** Missing for who has no say: a member of a group who is not an admin. */
  onAnswer?: (ours: boolean) => void;
  onLongPress?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [again, setAgain] = useState(false);
  const state = askState(answers);
  const said = answers?.mine;
  const g = group ? '_group' : '';
  // Another admin authorised it: there is nothing left to answer.
  const settled = group && state === 'yes';
  const asking = !mine && !!onAnswer && (said === undefined ? !settled : again);

  const status =
    mine || (group && said === undefined)
      ? { icon: STATE_ICON[state], text: t(`wa_import.ask_state_${state}${g}`) }
      : said === undefined
        ? null
        : { icon: STATE_ICON[said ? 'yes' : 'no'], text: t(`wa_import.ask_said_${said ? 'yes' : 'no'}${g}`) };

  const answer = (ours: boolean) => {
    setAgain(false);
    if (ours !== said) onAnswer?.(ours);
  };

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={[styles.tile, { backgroundColor: withAlpha(ink.accent, 0.14) }]}>
          <Ionicons name="logo-whatsapp" size={22} color={ink.accent} />
        </View>
        <View style={styles.grow}>
          <Text style={[styles.title, { color: ink.text }]}>
            {t(mine || (group && !onAnswer) ? `wa_import.ask_label${g}` : `wa_import.ask_title${g}`)}
          </Text>
          {mine ? null : <Text style={[styles.hint, { color: ink.soft }]}>{t('wa_import.ask_from', { name: asker })}</Text>}
        </View>
      </View>

      <View>
        {ask.title ? (
          <Text style={[styles.hint, styles.strong, { color: ink.text }]} numberOfLines={2}>
            {ask.title}
          </Text>
        ) : null}
        <Text style={[styles.hint, { color: ink.text }]}>
          {[count('messages', ask.count), ...(ask.files ? [count('files', ask.files)] : [])].join(' · ')}
        </Text>
        <Text style={[styles.hint, { color: ink.soft }]}>{t('wa_import.period', { from: day(ask.first), to: day(ask.last) })}</Text>
      </View>

      <Pressable
        onPress={() => setOpen((v) => !v)}
        onLongPress={onLongPress}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        hitSlop={6}
        style={styles.toggle}
      >
        <Ionicons name={open ? 'eye-off-outline' : 'eye-outline'} size={16} color={ink.accent} />
        <Text style={[styles.hint, styles.strong, { color: ink.accent }]}>{t(open ? 'wa_import.ask_hide' : 'wa_import.ask_show')}</Text>
      </Pressable>
      {open ? <AskLines ask={ask} nameOf={nameOf} ink={ink} /> : null}

      {asking ? (
        <>
          <View style={styles.buttons}>
            <Answer label={t(`wa_import.ask_yes${g}`)} filled ink={ink} onPress={() => answer(true)} />
            <Answer label={t(`wa_import.ask_no${g}`)} ink={ink} onPress={() => answer(false)} />
          </View>
          <Text style={[styles.micro, { color: ink.soft }]}>{t('wa_import.ask_seen_by', { name: asker })}</Text>
        </>
      ) : status ? (
        <View style={styles.status}>
          <Ionicons name={status.icon} size={16} color={ink.text} />
          <Text style={[styles.hint, styles.grow, { color: ink.text }]}>{status.text}</Text>
        </View>
      ) : null}
      {!mine && !asking && onAnswer && said !== undefined ? (
        <Pressable onPress={() => setAgain(true)} accessibilityRole="button" hitSlop={8}>
          <Text style={[styles.hint, styles.strong, { color: ink.accent }]}>{t('wa_import.ask_change')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const STATE_ICON = { waiting: 'time-outline', yes: 'checkmark-circle-outline', no: 'close-circle-outline' } as const;

function Answer({ label, filled, ink, onPress }: { label: string; filled?: boolean; ink: AskInk; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        { borderColor: ink.accent },
        filled && { backgroundColor: ink.accent },
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.hint, styles.buttonText, { color: filled ? ink.onAccent : ink.accent }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { minWidth: 236, maxWidth: 300, gap: Spacing.sm, paddingVertical: Spacing.xs },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm + 2 },
  tile: { width: 40, height: 40, borderRadius: Radii.md, alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1 },
  title: { ...Typography.body, fontSize: 15, lineHeight: 20, fontWeight: '600' },
  hint: { ...Typography.caption, fontSize: 13, lineHeight: 18 },
  micro: { ...Typography.caption, fontSize: 11, lineHeight: 15 },
  strong: { fontWeight: '600' },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs + 2, minHeight: 28 },
  lines: { borderLeftWidth: 2, paddingLeft: Spacing.sm + 2, gap: Spacing.sm },
  line: { gap: 1 },
  lineDay: { marginBottom: 2 },
  lineHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  lineName: { flexShrink: 1, fontWeight: '600' },
  buttons: { flexDirection: 'row', gap: Spacing.sm },
  button: {
    flex: 1,
    minHeight: 40,
    borderRadius: Radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  buttonText: { fontWeight: '600', textAlign: 'center' },
  pressed: { opacity: 0.7 },
  status: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs + 2 },
});
