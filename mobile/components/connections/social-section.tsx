import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { TargetSheet } from '@/components/connections/target-sheet';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { listShares, setSocial, type ShareDTO, type SocialDTO, type SocialPatch, type ToolkitDTO } from '@/data/api/integrations';
import { shareReason } from '@/data/also-to';
import { appAlert } from '@/data/dialog-store';
import { putApp } from '@/data/connections-store';
import { refreshInbox } from '@/data/inbox-store';
import { listTime } from '@/data/time-labels';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, t } from '@/i18n';

type Toggle = 'auto_stories' | 'auto_posts' | 'auto_channels' | 'inbox' | 'in_chats';

const AUTO = [
  { key: 'auto_stories', icon: 'aperture-outline' },
  { key: 'auto_posts', icon: 'images-outline' },
  { key: 'auto_channels', icon: 'megaphone-outline' },
] as const;

/**
 * Instagram and Facebook once connected (#337): which page, what goes there by
 * itself, their messages here, and how the last things sent there went.
 */
export function SocialSection({ app, social }: { app: ToolkitDTO; social: SocialDTO }) {
  const { colors, card } = useTheme();
  const [choosing, setChoosing] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [asked, setAsked] = useState<Partial<Record<Toggle, boolean>>>({});
  const [shares, setShares] = useState<ShareDTO[]>([]);
  const ready = !social.needs_page;

  useFocusEffect(
    useCallback(() => {
      let gone = false;
      listShares()
        .then((res) => !gone && setShares(res.shares.filter((s) => s.app === app.slug).slice(0, SHOWN)))
        .catch(() => {});
      return () => {
        gone = true;
      };
    }, [app.slug]),
  );

  const save = (patch: SocialPatch) =>
    setSocial(app.slug, patch)
      .then(putApp)
      .catch(() => appAlert(t('connections.failed_title'), t('connections.social_failed')));

  const onSwitch = (key: Toggle, on: boolean) => {
    setAsked((a) => ({ ...a, [key]: on }));
    void save({ [key]: on }).finally(() => {
      setAsked((a) => ({ ...a, [key]: undefined }));
      if (key === 'inbox' || key === 'in_chats') void refreshInbox();
    });
  };

  const toggle = (key: Toggle, icon: keyof typeof Ionicons.glyphMap, last: boolean, off: boolean, hint?: string) => {
    const label = t(`connections.${key}`);
    return (
      <View key={key}>
        <View style={[styles.row, off && styles.off]}>
          <Ionicons name={icon} size={22} color={colors.textSecondary} />
          <View style={styles.words}>
            <Text style={[Typography.body, { color: colors.text }]}>{label}</Text>
            {hint ? <Text style={[Typography.caption, { color: colors.textSecondary }]}>{hint}</Text> : null}
          </View>
          <Switch
            value={asked[key] ?? social[key]}
            disabled={off || asked[key] !== undefined}
            onValueChange={(v) => onSwitch(key, v)}
            accessibilityLabel={label}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor="#FFFFFF"
          />
        </View>
        {last ? null : <View style={[styles.divider, { backgroundColor: colors.divider }]} />}
      </View>
    );
  };

  const box = [styles.card, { backgroundColor: card, borderColor: colors.border }];
  return (
    <>
      {social.needs_page || social.page ? (
        <View style={styles.section}>
          <Label text={t('connections.page')} />
          <Pressable
            onPress={() => setChoosing(true)}
            style={({ pressed }) => [box, pressed && { backgroundColor: colors.surfaceMuted }]}
            accessibilityRole="button"
          >
            <View style={styles.row}>
              <Ionicons name="flag-outline" size={22} color={colors.textSecondary} />
              <Text style={[Typography.body, styles.words, { color: social.page ? colors.text : colors.primary }]} numberOfLines={1}>
                {social.page?.name ?? t('connections.choose_page')}
              </Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </View>
          </Pressable>
          <Hint text={t(social.page ? 'connections.page_hint' : 'connections.page_first')} />
        </View>
      ) : null}

      <View style={styles.section}>
        <Label text={t('connections.auto', { name: app.name })} />
        <View style={box}>
          {AUTO.map((a, i) => toggle(a.key, a.icon, i === AUTO.length - 1, !ready || !social.can_share))}
        </View>
        <Hint text={t(social.can_share ? `connections.auto_hint_${app.slug}` : 'connections.auto_off', { defaultValue: '' })} />
      </View>

      <View style={styles.section}>
        <Label text={t('connections.inbox_label')} />
        <View style={box}>
          {toggle('inbox', 'chatbubbles-outline', true, !ready, t('connections.inbox_hint', { name: app.name }))}
          {ready && social.inbox && !social.inbox_refused ? (
            <>
              <View style={[styles.divider, { backgroundColor: colors.divider }]} />
              {toggle('in_chats', 'list-outline', true, false, t('connections.in_chats_hint'))}
              <View style={[styles.divider, { backgroundColor: colors.divider }]} />
              <Pressable
                onPress={() => router.push({ pathname: '/inbox', params: { app: app.slug } })}
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceMuted }]}
                accessibilityRole="button"
              >
                <Ionicons name="mail-open-outline" size={22} color={colors.textSecondary} />
                <Text style={[Typography.body, styles.words, { color: colors.text }]}>{t('connections.inbox_open')}</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </Pressable>
            </>
          ) : null}
        </View>
        {social.inbox && social.inbox_refused ? (
          <View style={[styles.note, { backgroundColor: colors.surfaceMuted }]}>
            <Ionicons name="alert-circle-outline" size={20} color={colors.danger} />
            <Text style={[Typography.callout, styles.words, { color: colors.text }]}>
              {t('connections.inbox_refused', { name: app.name })}
            </Text>
          </View>
        ) : null}
        <View style={[styles.note, { backgroundColor: colors.surfaceMuted }]}>
          <Ionicons name="time-outline" size={20} color={colors.textSecondary} />
          <Text style={[Typography.callout, styles.words, { color: colors.text }]}>
            {t('inbox.window_rule', { name: app.name })}
          </Text>
        </View>
      </View>

      {shares.length > 0 ? (
        <View style={styles.section}>
          <Label text={t('connections.shares')} />
          <View style={box}>
            {shares.map((s, i) => (
              <View key={s.id}>
                <View style={styles.row}>
                  <Ionicons
                    name={s.status === 'done' ? 'checkmark-circle' : s.status === 'failed' ? 'close-circle' : 'time-outline'}
                    size={22}
                    color={s.status === 'done' ? colors.success : s.status === 'failed' ? colors.danger : colors.textMuted}
                  />
                  <View style={styles.words}>
                    <Text style={[Typography.body, { color: colors.text }]}>{t(`connections.kind_${s.kind}`)}</Text>
                    <Text style={[Typography.caption, { color: colors.textSecondary }]}>
                      {s.status === 'failed'
                        ? t(`connections.reason_${shareReason(s.reason)}`)
                        : t(s.status === 'done' ? 'connections.share_done' : 'connections.share_queued')}
                    </Text>
                  </View>
                  <Text style={[Typography.micro, { color: colors.textMuted }]}>
                    {listTime(s.created_at, new Date(), getLocale(), t('chat.yesterday'))}
                  </Text>
                </View>
                {i === shares.length - 1 ? null : <View style={[styles.divider, { backgroundColor: colors.divider }]} />}
              </View>
            ))}
          </View>
        </View>
      ) : null}

      <TargetSheet
        app={app.slug}
        title={choosing ? t('connections.page') : null}
        kind="page"
        single
        chosen={social.page ? [social.page] : []}
        busy={picked}
        onToggle={(page, on) => {
          if (!on) return setChoosing(false);
          setPicked([page.id]);
          void save({ page }).finally(() => {
            setPicked([]);
            setChoosing(false);
          });
        }}
        onClose={() => setChoosing(false)}
      />
    </>
  );
}

function Label({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <Text style={[Typography.label, { color: colors.textSecondary }]} accessibilityRole="header">
      {text}
    </Text>
  );
}

function Hint({ text }: { text: string }) {
  const { colors } = useTheme();
  return text ? <Text style={[Typography.caption, { color: colors.textMuted }]}>{text}</Text> : null;
}

/** How many of the last ones are worth seeing here. */
const SHOWN = 5;

const styles = StyleSheet.create({
  section: { gap: Spacing.sm },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: Radii.lg, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: Sizes.control,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  off: { opacity: 0.5 },
  words: { flex: 1, gap: Spacing.xxs },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: Spacing.lg + 22 + Spacing.md },
  note: { flexDirection: 'row', gap: Spacing.sm, borderRadius: Radii.lg, padding: Spacing.md },
});
