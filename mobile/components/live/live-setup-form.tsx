import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { LiveCoverPicker } from '@/components/live/live-cover-picker';
import { useLiveLook } from '@/components/live/live-parts';
import { DRAG_AWAY } from '@/components/ui/keyboard-away';
import { PeoplePicker, type PickablePerson } from '@/components/ui/people-picker';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { MODE_DEFAULT_SEATS, MODE_SEATS, type LiveAudience, type LiveMode, type SeatPolicy } from '@/data/api/lives';
import { useChats } from '@/data/chat-store';
import type { LiveLook } from '@/data/live-look';
import { withAlpha } from '@/data/theme-model';
import { t } from '@/i18n';

/**
 * Before going live: a title and who may watch.
 *
 * One form for every way in, so the choice reads the same everywhere. It is
 * the LIVE mode of the camera, drawn over the lens, and it is the whole of
 * `/live/setup` when a live starts from a chat, a group or a channel. What
 * differs is the first option: a live from somewhere has "the people there";
 * a live from the camera has no place.
 *
 * `compact` is the camera's version: the audience is a row of chips rather
 * than a list, so the picture behind it stays visible. Whoever draws the form
 * says what it stands on, with `LiveGround`: the camera, or the theme.
 */
type Option = { key: LiveAudience; icon: keyof typeof Ionicons.glyphMap; label: string; hint: string };

/** The modes available so far (#575); voice and screen come later. */
const MODES: { key: LiveMode; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'solo', icon: 'person' },
  { key: 'guests', icon: 'people' },
  { key: 'voice', icon: 'mic' },
  // Screen capture is Android-only for now; iOS needs a broadcast extension.
  ...(Platform.OS === 'android' ? [{ key: 'screen' as const, icon: 'phone-portrait' as const }] : []),
];

const POLICIES: { key: SeatPolicy; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'request', icon: 'hand-left' },
  { key: 'free', icon: 'enter' },
  { key: 'invite', icon: 'mail' },
];

export function LiveSetupForm({
  chat: chatId,
  channel,
  initialTitle,
  compact,
  snapshot,
}: {
  chat?: string;
  channel?: string;
  initialTitle?: string;
  compact?: boolean;
  /** A still from the camera behind the form (the camera's LIVE mode). */
  snapshot?: () => Promise<string | null>;
}) {
  const look = useLiveLook();
  const styles = useMemo(() => make(look), [look]);
  const { chats } = useChats();
  const chat = chatId ? chats.find((c) => c.id === chatId) : undefined;
  const joint = chat?.type === 'direct';
  const partner = chat?.title || chat?.peer_username || t('call.someone');

  const [title, setTitle] = useState(initialTitle ?? '');
  const [coverId, setCoverId] = useState<string | null>(null);
  const hasPlace = !!chatId || !!channel;
  const [audience, setAudience] = useState<LiveAudience>(hasPlace ? 'place' : 'contacts');
  const [picked, setPicked] = useState<PickablePerson[]>([]);
  const [picking, setPicking] = useState(false);
  const [mode, setMode] = useState<LiveMode>('solo');
  const [policy, setPolicy] = useState<SeatPolicy>('request');
  const [seatsByMode, setSeatsByMode] = useState(MODE_DEFAULT_SEATS);
  const seats = seatsByMode[mode] ?? 0;
  const hasSeats = mode in MODE_DEFAULT_SEATS;
  const setSeats = (f: (n: number) => number) =>
    setSeatsByMode((all) => ({ ...all, [mode]: Math.min(MODE_SEATS[mode] ?? 1, Math.max(1, f(all[mode] ?? 1))) }));

  const options: Option[] = [
    ...(hasPlace
      ? [
          {
            key: 'place' as const,
            icon: (joint ? 'people' : channel ? 'megaphone' : 'people-circle') as Option['icon'],
            label: joint
              ? t('live.aud_place_direct')
              : channel
                ? t('live.aud_place_channel')
                : t('live.aud_place_group'),
            hint: joint ? t('live.aud_place_direct_hint', { name: partner }) : t('live.aud_place_hint'),
          },
        ]
      : []),
    {
      key: 'contacts',
      icon: 'person-circle',
      label: joint ? t('live.aud_contacts_joint') : t('live.aud_contacts'),
      hint: t('live.aud_contacts_hint'),
    },
    {
      key: 'selected',
      icon: 'list-circle',
      label: t('live.aud_selected'),
      hint: picked.length ? t('live.aud_selected_count', { count: picked.length }) : t('live.aud_selected_hint'),
    },
    { key: 'public', icon: 'globe', label: t('live.aud_public'), hint: t('live.aud_public_hint') },
  ];

  const choose = (key: LiveAudience) => {
    setAudience(key);
    if (key === 'selected' && (picked.length === 0 || (compact && audience === 'selected'))) setPicking(true);
  };

  const canStart = audience !== 'selected' || picked.length > 0;

  const start = () => {
    if (!canStart) return;
    const q = new URLSearchParams();
    if (chatId) q.set('chat', chatId);
    if (channel) q.set('channel', channel);
    if (title.trim()) q.set('title', title.trim());
    if (coverId) q.set('cover_id', coverId);
    q.set('audience', audience);
    q.set('mode', mode);
    q.set('seat_policy', policy);
    if (hasSeats) q.set('seats', String(seats));
    if (audience === 'selected') q.set('viewers', picked.map((p) => p.id).join(','));
    router.replace(`/live/new?${q.toString()}`);
  };

  const fallbackAudience = hasPlace ? 'place' : 'contacts';
  const current = options.find((o) => o.key === audience);

  const titleInput = (
    <TextInput
      value={title}
      onChangeText={setTitle}
      placeholder={t('live.title_placeholder')}
      placeholderTextColor={look.soft}
      maxLength={100}
      style={compact ? styles.titleCompact : styles.title}
    />
  );

  const coverPicker = <LiveCoverPicker onChange={setCoverId} snapshot={snapshot} />;

  const goLive = (
    <Pressable
      onPress={start}
      disabled={!canStart}
      style={({ pressed }) => [styles.go, !canStart && styles.goDisabled, pressed && styles.goPressed]}
      accessibilityRole="button"
      accessibilityState={{ disabled: !canStart }}
    >
      <Ionicons name="radio" size={20} color={look.liveInk} />
      <Text style={styles.goText}>{t('live.go_live')}</Text>
    </Pressable>
  );

  const picker = (
    <PeoplePicker
      visible={picking}
      title={t('live.aud_selected')}
      confirmLabel={t('common.done')}
      onClose={() => {
        setPicking(false);
        if (picked.length === 0) setAudience(fallbackAudience);
      }}
      onConfirm={(people) => {
        setPicked(people);
        setPicking(false);
        if (people.length === 0) setAudience(fallbackAudience);
      }}
    />
  );

  if (compact) {
    return (
      <View style={styles.compact}>
        {titleInput}
        {coverPicker}
        <View style={[styles.chips, styles.chipsWrap]}>
          {MODES.map((m) => {
            const on = mode === m.key;
            return (
              <Pressable
                key={m.key}
                onPress={() => setMode(m.key)}
                style={[styles.chip, on && styles.chipOn]}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
              >
                <Ionicons name={m.icon} size={16} color={on ? look.offInk : look.text} />
                <Text style={[styles.chipText, on && styles.chipTextOn]}>{t(`live.mode_${m.key}`)}</Text>
              </Pressable>
            );
          })}
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
          keyboardShouldPersistTaps="handled"
        >
          {options.map((o) => {
            const on = audience === o.key;
            return (
              <Pressable
                key={o.key}
                onPress={() => choose(o.key)}
                style={[styles.chip, on && styles.chipOn]}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
              >
                <Ionicons name={o.icon} size={16} color={on ? look.offInk : look.text} />
                <Text style={[styles.chipText, on && styles.chipTextOn]}>{o.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <Text style={styles.compactHint} numberOfLines={2}>
          {current?.hint} {t('live.not_e2ee')}
        </Text>
        {goLive}
        {picker}
      </View>
    );
  }

  return (
    <>
      <KeyboardAwareScrollView keyboardDismissMode={DRAG_AWAY} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {titleInput}
        {coverPicker}

        {joint ? (
          <View style={styles.joint}>
            <Ionicons name="sparkles" size={16} color={look.live} />
            <Text style={styles.jointText}>{t('live.joint_note', { name: partner })}</Text>
          </View>
        ) : null}

        <Text style={styles.section}>{t('live.mode_title')}</Text>
        <View style={styles.modes}>
          {MODES.map((m) => {
            const on = mode === m.key;
            return (
              <Pressable
                key={m.key}
                onPress={() => setMode(m.key)}
                style={[styles.mode, on && styles.optionOn]}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
              >
                <Ionicons name={m.icon} size={26} color={on ? look.text : look.soft} />
                <Text style={styles.optionLabel}>{t(`live.mode_${m.key}`)}</Text>
                <Text style={[styles.optionHint, on && styles.optionHintOn]} numberOfLines={3}>
                  {t(`live.mode_${m.key}_hint`)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.section}>{t('live.who_can_watch')}</Text>
        <View style={styles.options}>
          {options.map((o) => {
            const on = audience === o.key;
            return (
              <Pressable
                key={o.key}
                onPress={() => choose(o.key)}
                style={[styles.option, on && styles.optionOn]}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
              >
                <Ionicons name={o.icon} size={26} color={on ? look.text : look.soft} />
                <View style={styles.optionBody}>
                  <Text style={styles.optionLabel}>{o.label}</Text>
                  <Text style={[styles.optionHint, on && styles.optionHintOn]} numberOfLines={2}>
                    {o.hint}
                  </Text>
                </View>
                {o.key === 'selected' && on ? (
                  <Pressable onPress={() => setPicking(true)} hitSlop={8}>
                    <Text style={styles.edit}>{t('live.edit_people')}</Text>
                  </Pressable>
                ) : (
                  <Ionicons
                    name={on ? 'radio-button-on' : 'radio-button-off'}
                    size={22}
                    color={on ? look.text : look.soft}
                  />
                )}
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.section}>{t('live.seats_title')}</Text>
        <View style={styles.options}>
          {POLICIES.map((p) => {
            const on = policy === p.key;
            return (
              <Pressable
                key={p.key}
                onPress={() => setPolicy(p.key)}
                style={[styles.option, on && styles.optionOn]}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
              >
                <Ionicons name={p.icon} size={22} color={on ? look.text : look.soft} />
                <View style={styles.optionBody}>
                  <Text style={styles.optionLabel}>{t(`live.seats_${p.key}`)}</Text>
                  <Text style={[styles.optionHint, on && styles.optionHintOn]} numberOfLines={2}>
                    {t(`live.seats_${p.key}_hint`)}
                  </Text>
                </View>
                <Ionicons
                  name={on ? 'radio-button-on' : 'radio-button-off'}
                  size={22}
                  color={on ? look.text : look.soft}
                />
              </Pressable>
            );
          })}
        </View>
        {hasSeats ? (
          <View style={styles.stepper}>
            <Text style={[styles.optionLabel, { flex: 1 }]}>{t('live.seats_count')}</Text>
            <Pressable
              onPress={() => setSeats((n) => n - 1)}
              hitSlop={8}
              style={styles.stepBtn}
              accessibilityLabel={t('live.seats_fewer')}
            >
              <Ionicons name="remove" size={20} color={look.text} />
            </Pressable>
            <Text style={styles.stepValue}>{seats}</Text>
            <Pressable
              onPress={() => setSeats((n) => n + 1)}
              hitSlop={8}
              style={styles.stepBtn}
              accessibilityLabel={t('live.seats_more')}
            >
              <Ionicons name="add" size={20} color={look.text} />
            </Pressable>
          </View>
        ) : null}

        <View style={styles.note}>
          <Ionicons name="information-circle-outline" size={15} color={look.soft} />
          <Text style={styles.noteText}>{t('live.not_e2ee')}</Text>
        </View>
      </KeyboardAwareScrollView>

      <View style={styles.footer}>{goLive}</View>
      {picker}
    </>
  );
}

const make = (look: LiveLook) => StyleSheet.create({
  body: { padding: Spacing.lg, gap: Spacing.lg },
  title: {
    ...Typography.h2,
    color: look.text,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: withAlpha(look.text, 0.3),
  },
  joint: {
    flexDirection: 'row',
    gap: Spacing.sm,
    alignItems: 'flex-start',
    padding: Spacing.md,
    borderRadius: Radii.lg,
    backgroundColor: withAlpha(look.live, 0.12),
  },
  jointText: { ...Typography.callout, color: look.text, flex: 1 },
  section: { ...Typography.label, color: look.soft },
  options: { gap: Spacing.sm, marginTop: -Spacing.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radii.lg,
    backgroundColor: look.chip,
    borderWidth: 1,
    borderColor: look.line,
  },
  optionOn: { borderColor: look.main, backgroundColor: look.chipOn },
  modes: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: -Spacing.sm },
  mode: {
    flexGrow: 1,
    flexBasis: '45%',
    gap: 4,
    padding: Spacing.md,
    borderRadius: Radii.lg,
    backgroundColor: look.chip,
    borderWidth: 1,
    borderColor: look.line,
  },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.md },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: look.chip,
  },
  stepValue: { ...Typography.h3, color: look.text, minWidth: 24, textAlign: 'center' },
  optionBody: { flex: 1 },
  optionLabel: { ...Typography.bodyStrong, color: look.text },
  optionHint: { ...Typography.caption, color: look.soft },
  // On the accent's tint the second colour falls under 4.5:1.
  optionHintOn: { color: look.text },
  edit: { ...Typography.label, color: look.text, textDecorationLine: 'underline' },
  note: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  noteText: { ...Typography.micro, color: look.soft, flex: 1 },
  footer: { padding: Spacing.lg },
  go: {
    height: 52,
    borderRadius: Radii.pill,
    backgroundColor: look.live,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  goDisabled: { opacity: 0.4 },
  goPressed: { opacity: 0.85 },
  goText: { ...Typography.bodyStrong, color: look.liveInk },

  compact: { gap: Spacing.md, paddingHorizontal: Spacing.lg },
  titleCompact: {
    ...Typography.h3,
    color: look.text,
    paddingVertical: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: withAlpha(look.text, 0.4),
  },
  chips: { gap: Spacing.sm, paddingRight: Spacing.lg },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', paddingRight: 0 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.pill,
    backgroundColor: look.chip,
    borderWidth: 1,
    borderColor: withAlpha(look.text, 0.16),
  },
  chipOn: { backgroundColor: look.off, borderColor: look.off },
  chipText: { ...Typography.label, color: look.text },
  chipTextOn: { color: look.offInk },
  compactHint: { ...Typography.micro, color: look.soft },
});
