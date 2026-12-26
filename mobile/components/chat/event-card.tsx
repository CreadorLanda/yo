import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cityLabel, minutesLabel } from '@/components/chat/event-form';
import { ScrollView, SheetModal } from '@/components/ui/sheet';
import { SheetEdge } from '@/components/ui/sheet-edge';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { openInApp } from '@/data/browser';
import type { BubbleInk } from '@/data/bubble-ink';
import { appAlert } from '@/data/dialog-store';
import { addToCalendar, shareEventFile } from '@/data/event-calendar';
import { answerEvent } from '@/data/event-rsvp';
import { useEventTally, type EventAnswer, type EventTally } from '@/data/event-tally';
import {
  clock,
  deviceZone,
  eventMoment,
  monthName,
  wallAt,
  weekdayName,
  zoneOffset,
  type EventMoment,
  type GroupEvent,
} from '@/data/event-time';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, t } from '@/i18n';

const ANSWERS: EventAnswer[] = ['going', 'maybe', 'no'];

/** setTimeout fires at once for anything longer than this. */
const LONGEST_WAIT = 2 ** 31 - 1;

/** Where the event stands, looked at again when that changes. */
function useMoment(event: GroupEvent): EventMoment {
  const [now, setNow] = useState(Date.now);
  const moment = eventMoment(event, now);
  const { until } = moment;
  useEffect(() => {
    if (until === null) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.min(Math.max(until - Date.now(), 0) + 50, LONGEST_WAIT));
    return () => clearTimeout(timer);
  }, [until, now]);
  return moment;
}

const span = (m: EventMoment, zone: string) => {
  const locale = getLocale();
  const from = wallAt(m.start, zone);
  const to = wallAt(m.end, zone);
  const sameDay = from.d === to.d && from.m === to.m && from.y === to.y;
  const end = sameDay ? clock(to) : `${to.d} ${monthName(m.end, zone, locale)}, ${clock(to)}`;
  return `${weekdayName(m.start, zone, locale)}, ${clock(from)} – ${end}`;
};

/** A group event with real times (#336): when, where, and who is going. */
export function EventCard({
  event,
  chatId,
  messageId,
  ink,
  onLongPress,
}: {
  event: GroupEvent;
  chatId?: string;
  messageId?: string;
  ink: BubbleInk;
  onLongPress?: () => void;
}) {
  const moment = useMoment(event);
  const tally = useEventTally(messageId);
  const [open, setOpen] = useState(false);
  const zone = deviceZone();
  const locale = getLocale();
  const on = moment.state === 'starting' || moment.state === 'running';
  // Before it is sent there is nothing to answer yet, and a copy sent to
  // another chat has nobody counting.
  const answer = chatId && messageId && tally ? (a: EventAnswer) => answerEvent(chatId, messageId, tally.mine === a ? '' : a) : null;

  return (
    <View style={styles.card}>
      <Pressable
        onPress={() => setOpen(true)}
        onLongPress={onLongPress}
        style={styles.top}
        accessibilityRole="button"
        accessibilityHint={t('events.details')}
      >
        <View style={[styles.cal, { backgroundColor: ink.fill }]}>
          <View style={[styles.calTop, { backgroundColor: ink.accent }]}>
            <Text style={[styles.calMonth, { color: ink.onAccent }]}>{monthName(moment.start, zone, locale).toUpperCase()}</Text>
          </View>
          <Text style={[styles.calDay, { color: ink.text }]}>{wallAt(moment.start, zone).d}</Text>
        </View>
        <View style={styles.words}>
          <Text style={[styles.state, { color: on ? ink.accent : ink.soft }]}>{t(`events.state_${moment.state}`)}</Text>
          <Text style={[styles.title, { color: ink.text }]} numberOfLines={2}>{event.title}</Text>
          <Line icon="time-outline" ink={ink}>{span(moment, zone)}</Line>
          {event.repeat !== 'none' ? <Line icon="repeat" ink={ink}>{t(`events.repeat_${event.repeat}`)}</Line> : null}
          {event.location ? <Line icon="location-outline" ink={ink}>{event.location}</Line> : null}
          {event.groupCall || event.link ? <Line icon="call-outline" ink={ink}>{t(event.groupCall ? 'events.group_call' : 'events.call')}</Line> : null}
        </View>
      </Pressable>

      {on && (event.groupCall || event.link) ? (
        <Pressable
          onPress={() => joinCall(event, chatId)}
          onLongPress={onLongPress}
          style={({ pressed }) => [styles.join, { backgroundColor: ink.accent }, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <Ionicons name="call" size={16} color={ink.onAccent} />
          <Text style={[styles.joinText, { color: ink.onAccent }]}>{t('events.join')}</Text>
        </Pressable>
      ) : null}

      {answer && moment.state !== 'over' ? (
        <View style={styles.answers} accessibilityRole="radiogroup">
          {ANSWERS.map((a) => {
            const mine = tally!.mine === a;
            return (
              <Pressable
                key={a}
                onPress={() => answer(a)}
                onLongPress={onLongPress}
                accessibilityRole="radio"
                accessibilityState={{ checked: mine }}
                accessibilityLabel={`${t(`events.${a}`)}, ${tally!.counts[a]}`}
                style={({ pressed }) => [styles.answer, { backgroundColor: mine ? ink.accent : ink.fill }, pressed && styles.pressed]}
              >
                <Text style={[styles.answerText, { color: mine ? ink.onAccent : ink.text }]} numberOfLines={1}>{t(`events.${a}`)}</Text>
                <Text style={[styles.answerCount, { color: mine ? ink.onAccent : ink.soft }]}>{tally!.counts[a]}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : tally && moment.state === 'over' ? (
        <Text style={[styles.meta, { color: ink.soft }]}>{t('events.went', { count: tally.counts.going })}</Text>
      ) : null}

      {open ? (
        <EventSheet event={event} moment={moment} tally={tally} chatId={chatId} messageId={messageId} onClose={() => setOpen(false)} />
      ) : null}
    </View>
  );
}

function joinCall(event: GroupEvent, chatId?: string) {
  if (event.groupCall && chatId) router.push(`/call/${chatId}?mode=voice`);
  else if (event.link) void openInApp(event.link).catch(() => appAlert(t('chats.action_failed_title'), t('chats.action_failed_body')));
}

function Line({ icon, ink, children }: { icon: keyof typeof Ionicons.glyphMap; ink: BubbleInk; children: string }) {
  return (
    <View style={styles.line}>
      <Ionicons name={icon} size={13} color={ink.soft} />
      <Text style={[styles.meta, { color: ink.soft }]} numberOfLines={1}>{children}</Text>
    </View>
  );
}

/** Everything about it, and the ways into a calendar. */
function EventSheet({
  event,
  moment,
  tally,
  chatId,
  messageId,
  onClose,
}: {
  event: GroupEvent;
  moment: EventMoment;
  tally?: EventTally;
  chatId?: string;
  messageId?: string;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const zone = deviceZone();
  const locale = getLocale();
  // Said twice only when the clocks there and here differ on that day.
  const elsewhere = zoneOffset(moment.start, event.timeZone) !== zoneOffset(moment.start, zone);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: zone }).format(moment.start);

  const share = () =>
    shareEventFile(event, messageId ?? 'new').catch(() => appAlert(t('chats.action_failed_title'), t('chats.action_failed_body')));
  const add = async () => {
    if (!(await addToCalendar(event))) await share();
  };

  return (
    <SheetModal onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('common.close')} />
        <View style={[styles.sheet, { backgroundColor: colors.surfaceElevated, paddingBottom: Math.max(insets.bottom, Spacing.lg) }]}>
          <SheetEdge />
          <View style={[styles.bar, { backgroundColor: colors.border }]} />
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sheetBody}>
            <Text style={[styles.sheetTitle, { color: colors.text }]}>{event.title}</Text>
            <Fact icon="time-outline" title={date} body={span(moment, zone)} />
            {elsewhere ? <Fact icon="globe-outline" title={t('events.zone_of', { city: cityLabel(event.timeZone) })} body={span(moment, event.timeZone)} /> : null}
            {event.repeat !== 'none' ? <Fact icon="repeat" title={t(`events.repeat_${event.repeat}`)} /> : null}
            {event.reminderMinutes ? <Fact icon="notifications-outline" title={t('events.before', { time: minutesLabel(event.reminderMinutes) })} body={t('events.reminder_who')} /> : null}
            {event.location ? <Fact icon="location-outline" title={event.location} /> : null}
            {event.groupCall || event.link ? (
              <Fact
                icon="call-outline"
                title={t(event.groupCall ? 'events.group_call' : 'events.call')}
                body={event.link}
                onPress={event.link ? () => joinCall(event, chatId) : undefined}
              />
            ) : null}
            {tally ? (
              <Fact
                icon="people-outline"
                title={ANSWERS.map((a) => `${t(`events.${a}`)} ${tally.counts[a]}`).join('  ·  ')}
              />
            ) : null}
            {event.description ? <Text style={[styles.description, { color: colors.text }]} selectable>{event.description}</Text> : null}
          </ScrollView>
          <View style={[styles.actions, { borderTopColor: colors.divider }]}>
            <Action icon="calendar-outline" label={t('events.add_to_calendar')} onPress={() => void add()} />
            <Action icon="share-outline" label={t('events.share_file')} onPress={() => void share()} />
          </View>
        </View>
      </View>
    </SheetModal>
  );
}

function Fact({ icon, title, body, onPress }: { icon: keyof typeof Ionicons.glyphMap; title: string; body?: string; onPress?: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={styles.fact} accessibilityRole={onPress ? 'link' : undefined}>
      <Ionicons name={icon} size={20} color={colors.textSecondary} />
      <View style={styles.words}>
        <Text style={[styles.factTitle, { color: colors.text }]}>{title}</Text>
        {body ? <Text style={[styles.factBody, { color: onPress ? colors.primary : colors.textSecondary }]} numberOfLines={2}>{body}</Text> : null}
      </View>
    </Pressable>
  );
}

function Action({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.action, pressed && styles.pressed]} accessibilityRole="button">
      <Ionicons name={icon} size={20} color={colors.primary} />
      <Text style={[styles.actionText, { color: colors.primary }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { minWidth: 248, gap: Spacing.sm, paddingVertical: Spacing.xs },
  top: { flexDirection: 'row', gap: Spacing.sm },
  cal: { width: 48, borderRadius: Radii.md, overflow: 'hidden', alignItems: 'center', alignSelf: 'flex-start' },
  calTop: { width: '100%', alignItems: 'center', paddingVertical: 3 },
  calMonth: { ...Typography.micro, fontWeight: '800' },
  calDay: { ...Typography.h3, paddingVertical: Spacing.xs },
  words: { flex: 1, gap: 2 },
  state: { ...Typography.micro, fontWeight: '700' },
  title: { ...Typography.bodyStrong },
  line: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  meta: { ...Typography.micro, flexShrink: 1 },
  join: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    minHeight: 40,
    borderRadius: Radii.pill,
  },
  joinText: { ...Typography.label },
  pressed: { opacity: 0.7 },
  answers: { flexDirection: 'row', gap: Spacing.xs },
  answer: { flex: 1, minHeight: 44, borderRadius: Radii.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.xs },
  answerText: { ...Typography.label },
  answerCount: { ...Typography.micro },

  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: Radii.xl, borderTopRightRadius: Radii.xl, paddingHorizontal: Spacing.lg, maxHeight: '88%' },
  bar: { width: 36, height: 4, borderRadius: Radii.pill, alignSelf: 'center', marginTop: Spacing.sm },
  sheetBody: { paddingVertical: Spacing.lg, gap: Spacing.lg },
  sheetTitle: { ...Typography.h3 },
  fact: { flexDirection: 'row', gap: Spacing.md },
  factTitle: { ...Typography.body },
  factBody: { ...Typography.caption },
  description: { ...Typography.body },
  actions: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: Spacing.sm },
  action: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 48 },
  actionText: { ...Typography.bodyStrong },
});
