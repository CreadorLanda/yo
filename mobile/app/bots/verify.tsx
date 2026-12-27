import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/ui/empty-state';
import { DRAG_AWAY } from '@/components/ui/keyboard-away';
import { PrimaryButton } from '@/components/ui/primary-button';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { ApiError } from '@/data/api/client';
import {
  getBotProfile,
  getBotRequest,
  sendBotRequest,
  withdrawBotRequest,
  type BotCategory,
  type BotProfileDTO,
  type BotRequestDTO,
} from '@/data/api/bots';
import { BOT_CATEGORIES, CATEGORY_ICONS, MAX_DEVELOPER_NAME, MAX_REQUEST_NOTE, requestProblems, type RequestField } from '@/data/bot-directory';
import { canModerate, hasFullRead, scopesFor } from '@/data/bot-policy';
import { appAlert } from '@/data/dialog-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * Asking the team to verify a bot (#327): who runs it, where its privacy
 * policy is and what it needs. Approved, it gets the badge and its page in the
 * directory; refused, the reason is here and the form can be sent again.
 */
export default function VerifyBotScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, card } = useTheme();
  const [bot, setBot] = useState<BotProfileDTO | null>(null);
  const [request, setRequest] = useState<BotRequestDTO | null>(null);
  const [state, setState] = useState<'loading' | 'failed' | 'ready'>('loading');
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);

  const [category, setCategory] = useState<BotCategory | ''>('');
  const [developer, setDeveloper] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [privacy, setPrivacy] = useState('');
  const [note, setNote] = useState('');
  const [readAll, setReadAll] = useState(false);
  const [moderate, setModerate] = useState(false);

  const load = useCallback(async () => {
    setState('loading');
    try {
      const [profile, last] = await Promise.all([getBotProfile(id), getBotRequest(id)]);
      setBot(profile);
      setRequest(last);
      // Sending again starts from what was sent before.
      if (last) {
        setCategory(last.category);
        setDeveloper(last.developer_name);
        setEmail(last.contact_email);
        setWebsite(last.website);
        setPrivacy(last.privacy_url);
        setNote(last.note);
        setReadAll(hasFullRead(last.requested_scopes));
        setModerate(canModerate(last.requested_scopes));
      }
      setState('ready');
    } catch {
      setState('failed');
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const body = {
    category,
    developer_name: developer,
    contact_email: email,
    website,
    privacy_url: privacy,
    note,
    requested_scopes: scopesFor({ readAll, moderate }),
  };
  const problems = requestProblems(body);
  const problem = (f: RequestField) => (tried && problems.includes(f) ? t(`bots.verify_bad_${f}`) : undefined);

  const send = async () => {
    setTried(true);
    if (problems.length > 0 || !category) return;
    setBusy(true);
    try {
      setRequest(await sendBotRequest(id, { ...body, category }));
      setTried(false);
    } catch (e) {
      // Sent from another phone meanwhile: show that one.
      if (e instanceof ApiError && e.code === 'verification_pending') void load();
      else appAlert(t('chats.action_failed_title'), t('chats.action_failed_body'));
    } finally {
      setBusy(false);
    }
  };

  const withdraw = async () => {
    setBusy(true);
    try {
      await withdrawBotRequest(id);
    } catch {
      // Decided meanwhile, or no network: what is there now says which.
    } finally {
      setBusy(false);
      void load();
    }
  };

  const pending = request?.status === 'pending';

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <ScreenBackdrop />
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('bot_link.back')}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
          {t('bots.verify_title')}
        </Text>
      </View>

      {state === 'loading' ? (
        <ActivityIndicator color={colors.primary} style={styles.body} />
      ) : state === 'failed' ? (
        <View style={styles.body}>
          <EmptyState icon="cloud-offline-outline" title={t('chats.action_failed_title')} description={t('chats.action_failed_body')} />
          <PrimaryButton label={t('connection.retry')} variant="secondary" onPress={() => void load()} />
        </View>
      ) : (
        <ScrollView keyboardDismissMode={DRAG_AWAY} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
          {pending ? (
            <Status icon="time-outline" tint={colors.primary} title={t('bots.verify_pending')} text={t('bots.verify_pending_body')} />
          ) : request?.status === 'rejected' ? (
            <Status icon="close-circle-outline" tint={colors.danger} title={t('bots.verify_rejected')} text={request.reason} />
          ) : bot?.verified ? (
            <Status icon="checkmark-circle-outline" tint={colors.success} title={t('bots.verify_done')} text={t('bots.verify_done_body')} />
          ) : (
            <Text style={[styles.hint, { color: colors.textSecondary }]}>{t('bots.verify_intro')}</Text>
          )}

          {pending ? (
            <PrimaryButton label={t('bots.verify_withdraw')} variant="secondary" loading={busy} onPress={() => void withdraw()} />
          ) : (
            <>
              <Text style={[styles.label, { color: colors.textSecondary }]}>{t('bots.verify_category')}</Text>
              <View style={styles.chips}>
                {BOT_CATEGORIES.map((c) => {
                  const on = c === category;
                  const ink = on ? colors.onPrimary : colors.textSecondary;
                  return (
                    <Pressable
                      key={c}
                      onPress={() => setCategory(c)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      style={[styles.chip, { backgroundColor: on ? colors.primary : card, borderColor: on ? colors.primary : colors.border }]}
                    >
                      <Ionicons name={CATEGORY_ICONS[c]} size={14} color={ink} />
                      <Text style={[styles.chipText, { color: ink }]}>{t(`bots.category_${c}`)}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {problem('category') ? <Text style={[styles.hint, { color: colors.danger }]}>{problem('category')}</Text> : null}

              <TextField label={t('bots.verify_developer')} value={developer} onChangeText={setDeveloper} maxLength={MAX_DEVELOPER_NAME} error={problem('developer_name')} />
              <TextField
                label={t('bots.verify_email')}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={254}
                error={problem('contact_email')}
              />
              <Text style={[styles.hint, { color: colors.textSecondary }]}>{t('bots.verify_email_hint')}</Text>
              <TextField
                label={t('bots.verify_privacy')}
                value={privacy}
                onChangeText={setPrivacy}
                placeholder="https://"
                keyboardType="url"
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={300}
                error={problem('privacy_url')}
              />
              <TextField
                label={t('bots.verify_website')}
                value={website}
                onChangeText={setWebsite}
                placeholder="https://"
                keyboardType="url"
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={300}
                error={problem('website')}
              />

              <Text style={[styles.label, { color: colors.textSecondary }]}>{t('bots.verify_needs')}</Text>
              <View style={[styles.card, { backgroundColor: card, borderColor: colors.border }]}>
                <Need label={t('bots.reads_all')} value={readAll} onChange={setReadAll} />
                <Need label={t('bots.moderates')} value={moderate} onChange={setModerate} />
              </View>
              <Text style={[styles.hint, { color: colors.textSecondary }]}>{t('bots.verify_needs_hint')}</Text>

              <TextField label={t('bots.verify_note')} value={note} onChangeText={setNote} multiline maxLength={MAX_REQUEST_NOTE} error={problem('note')} />
              <PrimaryButton label={t(bot?.verified ? 'bots.verify_update' : 'bots.verify_send')} loading={busy} onPress={() => void send()} />
            </>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function Status({ icon, tint, title, text }: { icon: keyof typeof Ionicons.glyphMap; tint: string; title: string; text: string }) {
  const { colors, card } = useTheme();
  return (
    <View style={[styles.card, styles.status, { backgroundColor: card, borderColor: tint }]}>
      <Ionicons name={icon} size={22} color={tint} />
      <View style={styles.statusText}>
        <Text style={[styles.statusTitle, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.hint, { color: colors.textSecondary }]}>{text}</Text>
      </View>
    </View>
  );
}

function Need({ label, value, onChange }: { label: string; value: boolean; onChange: (on: boolean) => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.need}>
      <Text style={[styles.needText, { color: colors.text }]}>{label}</Text>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={label} trackColor={{ true: colors.primary, false: colors.border }} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { ...Typography.h3, flex: 1 },
  body: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxl },
  label: { ...Typography.label, textTransform: 'uppercase', marginTop: Spacing.sm },
  hint: { ...Typography.caption },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    borderWidth: 1,
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  chipText: { ...Typography.label },
  card: { borderWidth: 1, borderRadius: Radii.lg, padding: Spacing.lg, gap: Spacing.md },
  status: { flexDirection: 'row' },
  statusText: { flex: 1, gap: Spacing.xxs },
  statusTitle: { ...Typography.bodyStrong },
  need: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  needText: { ...Typography.callout, flex: 1 },
});
