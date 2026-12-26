import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DRAG_AWAY } from '@/components/ui/keyboard-away';
import { PrimaryButton } from '@/components/ui/primary-button';
import { ScrollView } from '@/components/ui/sheet';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import {
  callLink,
  clock,
  DESCRIPTION_MAX,
  deviceZone,
  EVENT_REPEATS,
  eventAttachment,
  fromWall,
  LINK_MAX,
  monthName,
  nextTime,
  PLACE_MAX,
  readClock,
  remindersFor,
  TITLE_MAX,
  typeClock,
  wallAt,
  zoneCity,
  type EventRepeat,
  type GroupEvent,
} from '@/data/event-time';
import type { MessageAttachment } from '@/data/mock';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, t } from '@/i18n';

const LENGTHS = [30, 60, 120, 240];
/** Where most of our people are, after the phone's own zone. */
const ZONES = [
  'Africa/Luanda', 'Europe/Lisbon', 'Africa/Maputo', 'Atlantic/Cape_Verde', 'Africa/Sao_Tome', 'Africa/Bissau',
  'America/Sao_Paulo', 'Africa/Johannesburg', 'Europe/London', 'Europe/Paris', 'America/New_York', 'UTC',
];

/** Cities whose name is not the one in the zone's id. */
const NAMED = new Set(['lisbon', 'cape_verde', 'sao_tome', 'sao_paulo', 'johannesburg', 'london', 'new_york']);

export function cityLabel(zone: string): string {
  const key = zoneCity(zone).toLowerCase().replace(/ /g, '_');
  return NAMED.has(key) ? t(`events.city_${key}`) : zoneCity(zone);
}

type Day = { y: number; m: number; d: number };

const dayKey = (x: Day) => x.y * 10_000 + x.m * 100 + x.d;

export function minutesLabel(n: number): string {
  if (n % 1440 === 0) return t(n === 1440 ? 'events.one_day' : 'events.days', { count: n / 1440 });
  return n < 60 ? `${n} min` : n % 60 === 0 ? `${n / 60} h` : `${Math.floor(n / 60)} h ${n % 60} min`;
}

/** Making a group event (#336): what goes inside the sheet. */
export function EventForm({ onSend, canCall }: { onSend: (a: MessageAttachment) => void; canCall: boolean }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const home = useMemo(deviceZone, []);
  // The next whole hour that is at least half an hour away.
  const [first] = useState(() => wallAt(Math.ceil((Date.now() + 1_800_000) / 3_600_000) * 3_600_000, home));

  const [title, setTitle] = useState('');
  const [day, setDay] = useState<Day>({ y: first.y, m: first.m, d: first.d });
  const [time, setTime] = useState(clock({ h: first.h, min: 0 }));
  const [length, setLength] = useState(60);
  const [zone, setZone] = useState(home);
  const [zonesOpen, setZonesOpen] = useState(false);
  const [repeat, setRepeat] = useState<EventRepeat>('none');
  const [reminder, setReminder] = useState(30);
  const [place, setPlace] = useState('');
  const [groupCall, setGroupCall] = useState(false);
  const [link, setLink] = useState('');
  const [description, setDescription] = useState('');

  const at = readClock(time);
  const startsAt = at ? fromWall({ ...day, h: at.h, min: at.min }, zone) : null;
  const url = groupCall ? undefined : callLink(link);
  const badLink = !groupCall && link.trim().length > 0 && !url;

  const event: GroupEvent | null =
    title.trim() && startsAt !== null && !badLink
      ? {
          title: title.trim(),
          startsAt,
          endsAt: startsAt + length * 60_000,
          timeZone: zone,
          repeat,
          ...(reminder ? { reminderMinutes: reminder } : {}),
          location: place.trim() || undefined,
          description: description.trim() || undefined,
          link: url,
          groupCall: groupCall || undefined,
        }
      : null;
  const over = startsAt !== null && startsAt + length * 60_000 <= Date.now();
  const problem = !at
    ? t('events.bad_time')
    : over && (!event || !nextTime(event, Date.now()))
      ? t('events.already_over')
      : badLink
        ? t('events.bad_link')
        : null;

  const input = [styles.input, { backgroundColor: colors.surfaceMuted, borderColor: colors.border, color: colors.text }];
  const placeholder = { placeholderTextColor: colors.textMuted };

  return (
    <>
      <ScrollView
        keyboardDismissMode={DRAG_AWAY}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.body}
      >
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder={t('events.name')}
          accessibilityLabel={t('events.name')}
          {...placeholder}
          style={input}
          maxLength={TITLE_MAX}
        />

        <Section label={t('events.date')}>
          <MonthGrid day={day} onChange={setDay} zone={zone} />
        </Section>

        <Section label={t('events.time')}>
          <View style={styles.row}>
            <TextInput
              value={time}
              onChangeText={(v) => setTime(typeClock(v))}
              onBlur={() => at && setTime(clock(at))}
              keyboardType="number-pad"
              selectTextOnFocus
              accessibilityLabel={t('events.time')}
              placeholder="18:00"
              {...placeholder}
              style={[...input, styles.time]}
            />
            <Chips options={LENGTHS} value={length} onChange={setLength} label={minutesLabel} />
          </View>
          <Pressable
            onPress={() => setZonesOpen((v) => !v)}
            style={styles.zone}
            accessibilityRole="button"
            accessibilityState={{ expanded: zonesOpen }}
            accessibilityLabel={`${t('events.zone')}: ${cityLabel(zone)}`}
          >
            <Ionicons name="globe-outline" size={18} color={colors.textSecondary} />
            <Text style={[styles.zoneText, { color: colors.textSecondary }]}>{t('events.zone_of', { city: cityLabel(zone) })}</Text>
            <Ionicons name={zonesOpen ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textSecondary} />
          </Pressable>
          {zonesOpen ? (
            <Chips options={[home, ...ZONES.filter((z) => z !== home)]} value={zone} onChange={setZone} label={cityLabel} />
          ) : null}
        </Section>

        <Section label={t('events.repeat')}>
          <Chips
            options={[...EVENT_REPEATS]}
            value={repeat}
            onChange={(r) => {
              setRepeat(r);
              if (!remindersFor(r).includes(reminder)) setReminder(60);
            }}
            label={(r) => t(`events.repeat_${r}`)}
          />
        </Section>

        <Section label={t('events.reminder')}>
          <Chips
            options={remindersFor(repeat)}
            value={reminder}
            onChange={setReminder}
            label={(n) => (n ? t('events.before', { time: minutesLabel(n) }) : t('events.no_reminder'))}
          />
        </Section>

        <Section label={t('events.where')}>
          <TextInput
            value={place}
            onChangeText={setPlace}
            placeholder={t('events.place')}
            accessibilityLabel={t('events.place')}
            {...placeholder}
            style={input}
            maxLength={PLACE_MAX}
          />
          {canCall ? (
            <View style={styles.toggle}>
              <Text style={[styles.toggleText, { color: colors.text }]}>{t('events.group_call')}</Text>
              <Switch
                value={groupCall}
                onValueChange={setGroupCall}
                accessibilityLabel={t('events.group_call')}
                trackColor={{ true: colors.primary, false: colors.surfaceMuted }}
              />
            </View>
          ) : null}
          {groupCall ? null : (
            <TextInput
              value={link}
              onChangeText={setLink}
              placeholder={t('events.call_link')}
              accessibilityLabel={t('events.call_link')}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              {...placeholder}
              style={[...input, !canCall && styles.under]}
              maxLength={LINK_MAX}
            />
          )}
        </Section>

        <Section label={t('events.description')}>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder={t('events.description_hint')}
            accessibilityLabel={t('events.description')}
            multiline
            {...placeholder}
            style={[...input, styles.description]}
            maxLength={DESCRIPTION_MAX}
          />
        </Section>
      </ScrollView>
      <View style={[styles.foot, { paddingBottom: Math.max(insets.bottom, Spacing.md) }]}>
        {problem ? (
          <Text style={[styles.problem, { color: colors.danger }]} accessibilityLiveRegion="polite">
            {problem}
          </Text>
        ) : null}
        <PrimaryButton
          label={t('events.create')}
          disabled={!event || !!problem}
          onPress={() => event && onSend(eventAttachment(event, getLocale()))}
        />
      </View>
    </>
  );
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View>
      <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
      {children}
    </View>
  );
}

function Chips<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: T[];
  value: T;
  onChange: (v: T) => void;
  label: (v: T) => string;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.chips}>
      {options.map((o) => {
        const on = o === value;
        return (
          <Pressable
            key={String(o)}
            onPress={() => onChange(o)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={[styles.chip, { backgroundColor: on ? colors.primary : colors.surfaceMuted, borderColor: on ? colors.primary : colors.border }]}
          >
            <Text style={[styles.chipText, { color: on ? colors.onPrimary : colors.text }]}>{label(o)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** One month at a time. Days gone by cannot be chosen. */
function MonthGrid({ day, onChange, zone }: { day: Day; onChange: (d: Day) => void; zone: string }) {
  const { colors } = useTheme();
  const today = wallAt(Date.now(), zone);
  const [shown, setShown] = useState({ y: day.y, m: day.m });
  const locale = getLocale();

  const noon = Date.UTC(shown.y, shown.m - 1, 1, 12);
  const blanks = new Date(noon).getUTCDay();
  const count = new Date(Date.UTC(shown.y, shown.m, 0)).getUTCDate();
  const cells: (number | null)[] = [...Array<null>(blanks).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  // 3 January 2027 was a Sunday.
  const names = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale, { weekday: 'narrow', timeZone: 'UTC' }).format(Date.UTC(2027, 0, 3 + i, 12)),
  );

  const past = shown.y * 12 + shown.m <= today.y * 12 + today.m;
  const move = (by: number) => {
    const next = new Date(Date.UTC(shown.y, shown.m - 1 + by, 1));
    setShown({ y: next.getUTCFullYear(), m: next.getUTCMonth() + 1 });
  };

  return (
    <View style={[styles.month, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
      <View style={styles.monthHead}>
        <Pressable
          onPress={() => move(-1)}
          disabled={past}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={t('events.previous_month')}
          style={past && styles.faded}
        >
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </Pressable>
        <Text style={[styles.monthName, { color: colors.text }]}>
          {new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(noon)}
        </Text>
        <Pressable onPress={() => move(1)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('events.next_month')}>
          <Ionicons name="chevron-forward" size={20} color={colors.text} />
        </Pressable>
      </View>
      <View style={styles.week}>
        {names.map((n, i) => (
          <Text key={i} style={[styles.weekday, { color: colors.textMuted }]}>{n}</Text>
        ))}
      </View>
      {weeks.map((week, w) => (
        <View key={w} style={styles.week}>
          {week.map((d, i) => {
            if (!d) return <View key={i} style={styles.cell} />;
            const here = { ...shown, d };
            const on = dayKey(here) === dayKey(day);
            const gone = dayKey(here) < dayKey(today);
            const now = dayKey(here) === dayKey(today);
            return (
              <Pressable
                key={i}
                onPress={() => onChange(here)}
                disabled={gone}
                style={styles.cell}
                accessibilityRole="button"
                accessibilityState={{ selected: on, disabled: gone }}
                accessibilityLabel={`${d} ${monthName(noon, 'UTC', locale)}`}
              >
                <View style={[styles.dot, on && { backgroundColor: colors.primary }]}>
                  <Text
                    style={[
                      styles.date,
                      { color: on ? colors.onPrimary : gone ? colors.textMuted : now ? colors.primary : colors.text },
                      (on || now) && styles.dateStrong,
                      gone && styles.faded,
                    ]}
                  >
                    {d}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingTop: Spacing.xs, paddingBottom: Spacing.md },
  label: { ...Typography.label, marginTop: Spacing.lg, marginBottom: Spacing.sm },
  input: { ...Typography.body, borderWidth: 1, borderRadius: Radii.md, paddingHorizontal: Spacing.md, paddingVertical: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  time: { width: 84, textAlign: 'center', fontWeight: '700' },
  zone: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, paddingVertical: Spacing.md },
  zoneText: { ...Typography.caption },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, flexShrink: 1 },
  chip: { borderWidth: 1, borderRadius: Radii.pill, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  chipText: { ...Typography.label },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: Spacing.md },
  toggleText: { ...Typography.body, flex: 1 },
  under: { marginTop: Spacing.sm },
  description: { minHeight: 84, textAlignVertical: 'top' },
  foot: { paddingTop: Spacing.sm, gap: Spacing.sm },
  problem: { ...Typography.caption, textAlign: 'center' },
  month: { borderWidth: 1, borderRadius: Radii.lg, padding: Spacing.sm },
  monthHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.sm },
  monthName: { ...Typography.bodyStrong },
  week: { flexDirection: 'row' },
  weekday: { ...Typography.micro, flex: 1, textAlign: 'center', paddingVertical: Spacing.xs },
  cell: { flex: 1, height: 40, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  date: { ...Typography.callout },
  dateStrong: { fontWeight: '700' },
  faded: { opacity: 0.4 },
});
