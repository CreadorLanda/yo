import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ForwardPicker } from '@/components/chat/forward-picker';
import { PrimaryButton } from '@/components/ui/primary-button';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { AboutImport, HowToExport } from '@/components/whatsapp/how-to-export';
import { MemberSheet } from '@/components/whatsapp/member-sheet';
import { AskSheet } from '@/components/whatsapp/ask-sheet';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useCurrentUser } from '@/data/auth-store';
import { displayChatName } from '@/data/chat-identity';
import { useChats } from '@/data/chat-store';
import type { StoredImport } from '@/data/db/imports';
import { appAlert } from '@/data/dialog-store';
import { isGroupAdmin, refreshGroup, useGroup } from '@/data/group-store';
import {
  askFor,
  askToMove,
  deleteImport,
  deleteSealed,
  moveImport,
  NothingNew,
  planImport,
  startImport,
  syncImports,
  useImports,
  type ImportProgress,
  type Plan,
} from '@/data/imports-store';
import { setIncomingImport, useIncomingImport } from '@/data/incoming-imports';
import { backupOnThisPhone, backupStatus } from '@/data/key-backup-store';
import { formatBytes } from '@/data/media-cache';
import { withAlpha } from '@/data/theme-model';
import { showToast } from '@/data/toast-store';
import type { AskLine, AskRecord, ImportAsk } from '@/data/whatsapp/ask';
import { openPicked, type Picked } from '@/data/whatsapp/files';
import { guessKind, guessMe, matchMembers, sameName } from '@/data/whatsapp/guess';
import { parseExport, type ParsedChat } from '@/data/whatsapp/parse';
import { NotAnExport, type ExportSource } from '@/data/whatsapp/source';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, t } from '@/i18n';
import { clearShared } from '@/modules/shared-files';

/**
 * Bringing conversations from WhatsApp (#771): how to export one, choosing the
 * file, who is who in it, and what was brought so far. `?chat=` comes from a
 * chat's own page, and is where the messages go unless something else is chosen.
 */

type Read = { picked: Picked[]; source: ExportSource; chat: ParsedChat; title: string };

const TYPES = ['application/zip', 'application/x-zip-compressed', 'application/octet-stream', 'text/plain', 'image/*', 'video/*', 'audio/*'];

const num = (n: number) => n.toLocaleString(getLocale());
const count = (key: string, n: number) => t(`wa_import.${key}`, { count: n, n: num(n) });
const day = (ms: number) => new Date(ms).toLocaleDateString(getLocale(), { day: 'numeric', month: 'short', year: 'numeric' });

export default function WhatsAppImportScreen() {
  const { colors, isDark } = useTheme();
  const { chat: fromChat } = useLocalSearchParams<{ chat?: string }>();
  const [read, setRead] = useState<Read | null>(null);
  const [reading, setReading] = useState(false);
  const incoming = useIncomingImport();

  /** What another app handed over is a whole conversation in the clear: it goes once it was used or given up. */
  const close = useCallback(() => {
    setRead(null);
    void clearShared();
  }, []);
  useEffect(() => () => void clearShared(), []);

  const open = useCallback(async (picked: Picked[]) => {
    setReading(true);
    // The spinner first: a long conversation keeps the phone busy for a while.
    await new Promise((r) => setTimeout(r, 60));
    try {
      const source = await openPicked(picked);
      const chat = parseExport(source.text, { files: source.files.keys() });
      if (!chat.people.length) {
        appAlert(t('wa_import.empty_title'), t('wa_import.empty_body'));
        return;
      }
      setRead({ picked, source, chat, title: source.title ?? chat.people[0].name });
    } catch (err) {
      const bad = err instanceof NotAnExport;
      appAlert(t(bad ? 'wa_import.bad_title' : 'wa_import.failed_title'), t(bad ? 'wa_import.bad_body' : 'wa_import.failed_body'));
    } finally {
      setReading(false);
    }
  }, []);

  // Handed over by the system, from WhatsApp's own list of apps.
  useEffect(() => {
    if (!incoming) return;
    setIncomingImport(null);
    void open(incoming);
  }, [incoming, open]);

  const choose = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: TYPES, multiple: true, copyToCacheDirectory: true }).catch(() => null);
    if (!res || res.canceled || !res.assets.length) return;
    await open(res.assets.map((a) => ({ name: a.name, uri: a.uri, ...(a.file ? { blob: a.file } : {}) })));
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <ScreenBackdrop />
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable
          onPress={() => (read ? close() : router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t('auth.back')}
        >
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1} accessibilityRole="header">
          {t('wa_import.title')}
        </Text>
      </View>
      {reading ? (
        <View style={styles.reading}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.body, { color: colors.textSecondary }]}>{t('wa_import.reading')}</Text>
        </View>
      ) : read ? (
        <Choose read={read} fromChat={fromChat} onDone={close} />
      ) : (
        <Home onChoose={() => void choose()} />
      )}
    </SafeAreaView>
  );
}

// ── What was brought, and how to bring more ───────────────────────────────

function Home({ onChoose }: { onChoose: () => void }) {
  const { colors, card } = useTheme();
  const { list, progress, onlyHere, sealed, restoring, usedBytes, maxBytes } = useImports();
  const { chats } = useChats();
  /** Whether the keys of these are safe with a PIN, made here or on another phone. Unknown says nothing. */
  const [pin, setPin] = useState<'here' | 'elsewhere' | 'none' | null>(null);
  const [moving, setMoving] = useState<StoredImport | null>(null);
  /** The request to the people of a chat, looked at before it goes. */
  const [asking, setAsking] = useState<{ imp: StoredImport; chatId: string; ask: ImportAsk } | null>(null);
  const askerNames = useAskNames(asking?.chatId, asking?.ask.group);

  useFocusEffect(
    useCallback(() => {
      void syncImports();
      Promise.all([backupOnThisPhone(), backupStatus()]).then(
        ([here, s]) => setPin(!s.exists || !s.has_blob ? 'none' : here ? 'here' : 'elsewhere'),
        () => {},
      );
    }, []),
  );

  const nameOf = (chatId: string | null) => {
    const c = chatId ? chats.find((x) => x.id === chatId) : undefined;
    return c ? displayChatName(c, t('chats.saved_messages'), 'Chat') : null;
  };

  const failed = () => showToast(t('wa_import.move_failed'), 'error');
  const move = async (imp: StoredImport, chatId: string | null) => {
    setMoving(null);
    try {
      const to = chats.find((c) => c.id === chatId);
      // An admin of the group decides it here; anybody else asks one.
      const alone = !chatId || !!to?.is_self || (to?.type === 'group' && isGroupAdmin(await refreshGroup(chatId)));
      if (alone) return await moveImport(imp.id, chatId);
      const ask = await askFor(imp.id);
      if (ask) setAsking({ imp, chatId, ask });
    } catch {
      failed();
    }
  };

  const send = () => {
    if (!asking) return;
    setAsking(null);
    askToMove(asking.imp.id, asking.chatId, asking.ask).catch(failed);
  };

  const options = (imp: StoredImport) => {
    const there = nameOf(imp.meta.chatId);
    const ask = there ? undefined : imp.meta.ask;
    const waiting = ask?.answer === 'waiting';
    appAlert(imp.meta.title, count('messages', imp.meta.count), [
      ...(ask && ask.messageId !== null ? [{ text: t('wa_import.ask_open'), onPress: () => router.push(`/chat/${ask.chatId}?message=${ask.messageId}`) }] : []),
      ...(ask && !waiting ? [{ text: t(imp.meta.kind === 'group' ? 'wa_import.ask_again_group' : 'wa_import.ask_again'), onPress: () => void move(imp, ask.chatId) }] : []),
      ...(waiting ? [{ text: t('wa_import.ask_cancel'), onPress: () => void move(imp, null) }] : []),
      ...(there ? [{ text: t('wa_import.view_archive'), onPress: () => router.push(`/whatsapp-import/${imp.id}`) }] : []),
      { text: t(there || ask ? 'wa_import.move_other' : 'wa_import.move'), onPress: () => setMoving(imp) },
      ...(there ? [{ text: t('wa_import.make_archive'), onPress: () => void move(imp, null) }] : []),
      {
        text: t('wa_import.delete'),
        style: 'destructive' as const,
        onPress: () =>
          appAlert(t('wa_import.delete_title'), t('wa_import.delete_body'), [
            { text: t('common.cancel'), style: 'cancel' },
            {
              text: t('common.delete'),
              style: 'destructive',
              onPress: () => void deleteImport(imp.id).catch(() => showToast(t('wa_import.delete_failed'), 'error')),
            },
          ]),
      },
      { text: t('common.cancel'), style: 'cancel' as const },
    ]);
  };

  const dropSealed = () =>
    appAlert(t('wa_import.delete_title'), t('wa_import.sealed_delete_body'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => void deleteSealed().catch(() => showToast(t('wa_import.delete_failed'), 'error')),
      },
    ]);

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      {sealed.length > 0 && (pin === 'elsewhere' || pin === 'here') ? (
        <Notice icon="key-outline" body={count('sealed', sealed.length)} action={t('wa_import.sealed_action')} onPress={() => router.push('/key-backup?restore=1')} />
      ) : null}
      {sealed.length > 0 && pin === 'none' ? (
        <Notice icon="lock-closed-outline" body={count('sealed_no_pin', sealed.length)} action={t('wa_import.sealed_delete')} quiet onPress={dropSealed} />
      ) : null}
      {pin === 'none' && list.length > 0 ? (
        <Notice
          icon="shield-outline"
          title={t('wa_import.pin_title')}
          body={t('wa_import.pin_body')}
          action={t('wa_import.pin_action')}
          onPress={() => router.push('/key-backup')}
        />
      ) : null}
      {restoring ? (
        <View style={styles.busy}>
          <ActivityIndicator color={colors.primary} />
          <Text style={[styles.hint, styles.grow, { color: colors.textSecondary }]}>{t('wa_import.restoring')}</Text>
        </View>
      ) : null}

      {list.length > 0 ? (
        <View style={[styles.card, { backgroundColor: card, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]} accessibilityRole="header">
            {t('wa_import.list_title')}
          </Text>
          {[...list].reverse().map((imp) => {
            const there = nameOf(imp.meta.chatId);
            return (
              <View key={imp.id} style={styles.item}>
                <Pressable
                  style={styles.itemMain}
                  onPress={() => router.push(there ? `/chat/${imp.meta.chatId}` : `/whatsapp-import/${imp.id}`)}
                  accessibilityRole="button"
                >
                  <View style={[styles.badge, { backgroundColor: withAlpha(colors.primary, 0.12) }]}>
                    <Ionicons name={imp.meta.kind === 'group' ? 'people-outline' : 'person-outline'} size={20} color={colors.primary} />
                  </View>
                  <View style={styles.grow}>
                    <Text style={[styles.itemTitle, { color: colors.text }]} numberOfLines={1}>
                      {imp.meta.title}
                    </Text>
                    <Text style={[styles.hint, { color: colors.textSecondary }]} numberOfLines={2}>
                      {[count('messages', imp.meta.count), there ? t('wa_import.in_chat', { name: there }) : t('wa_import.as_archive')].join(' · ')}
                    </Text>
                    {imp.meta.ask && !there ? <Asked ask={imp.meta.ask} group={imp.meta.kind === 'group'} name={nameOf(imp.meta.ask.chatId) ?? imp.meta.title} /> : null}
                    <State imp={imp} progress={progress[imp.id]} onlyHere={onlyHere[imp.id] ?? 0} />
                  </View>
                </Pressable>
                <Pressable
                  onPress={() => options(imp)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={t('wa_import.options', { name: imp.meta.title })}
                >
                  <Ionicons name="ellipsis-horizontal" size={20} color={colors.textSecondary} />
                </Pressable>
              </View>
            );
          })}
          {maxBytes && usedBytes ? (
            <Text style={[styles.hint, { color: colors.textMuted }]}>
              {t('wa_import.usage', { used: formatBytes(usedBytes), max: formatBytes(maxBytes) })}
            </Text>
          ) : null}
        </View>
      ) : (
        <View style={styles.lead}>
          <View style={[styles.hero, { backgroundColor: withAlpha(colors.primary, 0.12) }]}>
            <Ionicons name="logo-whatsapp" size={30} color={colors.primary} />
            <Ionicons name="arrow-forward" size={20} color={colors.textSecondary} />
            <Ionicons name="chatbubbles" size={30} color={colors.primary} />
          </View>
          <Text style={[styles.leadTitle, { color: colors.text }]}>{t('wa_import.lead_title')}</Text>
          <Text style={[styles.body, styles.centre, { color: colors.textSecondary }]}>{t('wa_import.lead_body')}</Text>
        </View>
      )}

      <PrimaryButton label={t(list.length ? 'wa_import.choose_another' : 'wa_import.choose_file')} onPress={onChoose} />
      <HowToExport />
      <AboutImport />

      <ForwardPicker
        count={moving ? 1 : 0}
        only={moving?.meta.kind}
        title={t(moving?.meta.kind === 'group' ? 'wa_import.pick_group' : 'wa_import.pick_chat')}
        excludeChatId={moving?.meta.chatId ?? moving?.meta.ask?.chatId ?? undefined}
        onClose={() => setMoving(null)}
        onPick={(chatId) => moving && void move(moving, chatId)}
      />
      <AskSheet
        ask={asking?.ask ?? null}
        to={nameOf(asking?.chatId ?? null) ?? ''}
        nameOf={askerNames}
        onSend={send}
        onClose={() => setAsking(null)}
      />
    </ScrollView>
  );
}

function Notice({
  icon,
  title,
  body,
  action,
  quiet,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title?: string;
  body: string;
  action: string;
  quiet?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: withAlpha(colors.primary, 0.1), borderColor: withAlpha(colors.primary, 0.3) }]}>
      <View style={styles.noticeRow}>
        <Ionicons name={icon} size={22} color={colors.primary} />
        <View style={styles.grow}>
          {title ? <Text style={[styles.itemTitle, { color: colors.text }]}>{title}</Text> : null}
          <Text style={[styles.hint, styles.noticeBody, { color: colors.text }]}>{body}</Text>
        </View>
      </View>
      <PrimaryButton label={action} variant={quiet ? 'secondary' : 'primary'} onPress={onPress} />
    </View>
  );
}

/** What the lines of a request call each person, for who is sending it. */
function useAskNames(chatId: string | null | undefined, inGroup: boolean | undefined): (from: AskLine['from']) => string {
  const { chats } = useChats();
  const group = useGroup(inGroup && chatId ? chatId : undefined);
  const chat = chats.find((c) => c.id === chatId);
  return (from) => {
    if (from === 'me') return t('wa_import.ask_you');
    if (from === 'you') return chat ? displayChatName(chat, '', t('wa_import.ask_other')) : t('wa_import.ask_other');
    return group?.members?.find((m) => m.id === from)?.name ?? t('wa_import.ask_other');
  };
}

function Asked({ ask, group, name }: { ask: AskRecord; group: boolean; name: string }) {
  const { colors } = useTheme();
  const waiting = ask.answer === 'waiting';
  const key =
    ask.answer === 'refused' ? (group ? 'not_asked_group' : 'not_asked') : ask.answer === 'no' ? (group ? 'said_no_group' : 'said_no') : ask.messageId === null ? (group ? 'waiting_send_group' : 'waiting_send') : group ? 'waiting_for_group' : 'waiting_for';
  return (
    <View style={[styles.stateRow, styles.stateTop]}>
      <Ionicons style={styles.stateIcon} name={waiting ? 'time-outline' : 'close-circle-outline'} size={12} color={waiting ? colors.primary : colors.danger} />
      <Text style={[styles.micro, styles.grow, { color: waiting ? colors.primary : colors.danger }]}>{t(`wa_import.${key}`, { name })}</Text>
    </View>
  );
}

function State({ imp, progress, onlyHere }: { imp: StoredImport; progress?: ImportProgress; onlyHere: number }) {
  const { colors } = useTheme();
  const share = progress && progress.total ? progress.done / progress.total : 0;
  let line: string;
  if (progress) line = t(`wa_import.state_${progress.phase}`, { done: num(progress.done), total: num(progress.total) });
  else if (imp.state === 'sending') line = t('wa_import.state_waiting');
  else if (imp.state === 'here') line = t('wa_import.state_here');
  else line = t('wa_import.state_done');
  const ok = imp.state === 'done' && !progress;
  return (
    <View style={styles.state}>
      <View style={styles.stateRow}>
        <Ionicons
          name={ok ? 'lock-closed' : imp.state === 'here' ? 'phone-portrait-outline' : 'cloud-upload-outline'}
          size={12}
          color={ok ? colors.success : colors.textMuted}
        />
        <Text style={[styles.micro, styles.grow, { color: colors.textMuted }]}>{line}</Text>
      </View>
      {progress ? (
        <View style={[styles.track, { backgroundColor: colors.surfaceMuted }]}>
          <View style={[styles.bar, { backgroundColor: colors.primary, width: `${Math.round(share * 100)}%` }]} />
        </View>
      ) : null}
      {onlyHere > 0 && imp.state === 'done' ? (
        <Text style={[styles.micro, { color: colors.textMuted }]}>{count('only_here', onlyHere)}</Text>
      ) : null}
    </View>
  );
}

// ── Who is who, and where it goes ─────────────────────────────────────────

function Choose({ read, fromChat, onDone }: { read: Read; fromChat?: string; onDone: () => void }) {
  const { colors, card } = useTheme();
  const { chats } = useChats();
  const user = useCurrentUser();
  const myName = user?.display_name ?? '';
  const names = useMemo(() => read.chat.people.map((p) => p.name), [read]);
  const given = chats.find((c) => c.id === fromChat);

  const [kind, setKind] = useState<'direct' | 'group'>(() =>
    given ? (given.type === 'group' ? 'group' : 'direct') : guessKind(names, read.source.title),
  );
  const [me, setMe] = useState<number | null>(() => guessMe(names, read.source.title, guessKind(names, read.source.title), myName));
  const [chatId, setChatId] = useState<string | null>(
    () =>
      given?.id ??
      chats.find((c) => !c.is_self && (c.type === 'group') === (guessKind(names, read.source.title) === 'group') && sameName(c.title ?? '', read.title))?.id ??
      null,
  );
  const [picking, setPicking] = useState(false);
  const [matching, setMatching] = useState<number | null>(null);
  /** What was said by hand, over what the names say. */
  const [said, setSaid] = useState<Record<number, string | null>>({});
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const askNames = useAskNames(chatId, kind === 'group');

  const chat = chats.find((c) => c.id === chatId);
  const group = useGroup(kind === 'group' && chatId ? chatId : undefined);
  useEffect(() => {
    if (kind === 'group' && chatId) void refreshGroup(chatId);
  }, [kind, chatId]);
  const runsIt = isGroupAdmin(group);
  const members = useMemo(() => (group?.members ?? []).filter((m) => !m.isBot && m.id !== user?.id), [group, user?.id]);
  const matched = useMemo(() => matchMembers(names, members, me), [names, members, me]);
  const memberOf = (i: number): string | undefined => (i in said ? (said[i] ?? undefined) : matched[i]);

  const rows = read.chat.messages;
  const files = read.source.files.size;

  const switchKind = (to: 'direct' | 'group') => {
    if (to === kind) return;
    setKind(to);
    setChatId(given && (given.type === 'group') === (to === 'group') ? given.id : null);
    setSaid({});
  };

  const bring = async (what: Plan) => {
    await startImport(read.source, read.picked, what);
    setPlan(null);
    // With somebody to ask, the word comes once the request is on its way.
    if (!what.ask) showToast(t('wa_import.started'), 'success');
    onDone();
  };

  const confirm = async () => {
    if (!plan || busy) return;
    setBusy(true);
    try {
      await bring(plan);
    } catch {
      setPlan(null);
      appAlert(t('wa_import.failed_title'), t('wa_import.failed_body'));
    } finally {
      setBusy(false);
    }
  };

  const start = async () => {
    if (me === null || busy) return;
    setBusy(true);
    try {
      const peer = kind === 'direct' ? (chat?.peer_user_id ?? undefined) : undefined;
      const next = await planImport(
        read.source,
        read.chat,
        {
          kind,
          title: read.title,
          chatId,
          people: names.map((name, i) => {
            if (i === me) return { name, me: true };
            const userId = kind === 'direct' ? peer : memberOf(i);
            return userId ? { name, userId } : { name };
          }),
        },
        !!chat?.is_self || (kind === 'group' && !!chatId && isGroupAdmin(await refreshGroup(chatId))),
      );
      // Somebody else decides: they see what they are asked only after I did.
      if (next.ask) setPlan(next);
      else await bring(next);
    } catch (err) {
      if (err instanceof NothingNew) appAlert(t('wa_import.nothing_new_title'), t('wa_import.nothing_new_body'));
      else appAlert(t('wa_import.failed_title'), t('wa_import.failed_body'));
    } finally {
      setBusy(false);
    }
  };

  const cardStyle = [styles.card, { backgroundColor: card, borderColor: colors.border }];
  return (
    <>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={cardStyle}>
          <Text style={[styles.hint, { color: colors.textSecondary }]}>{t('wa_import.found')}</Text>
          <Text style={[styles.foundTitle, { color: colors.text }]}>{read.title}</Text>
          <Text style={[styles.hint, { color: colors.textSecondary }]}>
            {[count('messages', rows.length), files ? count('files', files) : t('wa_import.found_no_media')].join(' · ')}
          </Text>
          <Text style={[styles.hint, { color: colors.textSecondary }]}>
            {t('wa_import.period', { from: day(rows[0].at), to: day(rows[rows.length - 1].at) })}
          </Text>
          <View style={styles.kinds} accessibilityRole="radiogroup">
            {(['direct', 'group'] as const).map((k) => (
              <Pressable
                key={k}
                onPress={() => switchKind(k)}
                accessibilityRole="radio"
                accessibilityState={{ checked: k === kind }}
                style={[
                  styles.kind,
                  { borderColor: k === kind ? colors.primary : colors.border },
                  k === kind && { backgroundColor: withAlpha(colors.primary, 0.12) },
                ]}
              >
                <Ionicons name={k === 'group' ? 'people-outline' : 'person-outline'} size={16} color={k === kind ? colors.primary : colors.textSecondary} />
                <Text style={[styles.hint, styles.kindText, { color: k === kind ? colors.primary : colors.textSecondary }]}>{t(`wa_import.kind_${k}`)}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={cardStyle}>
          <Text style={[styles.cardTitle, { color: colors.text }]} accessibilityRole="header">
            {t('wa_import.who_are_you')}
          </Text>
          <Text style={[styles.hint, { color: colors.textSecondary }]}>{t('wa_import.who_are_you_hint')}</Text>
          {read.chat.people.map((p, i) => (
            <Pressable
              key={p.name}
              onPress={() => setMe(i)}
              accessibilityRole="radio"
              accessibilityState={{ checked: me === i }}
              style={styles.option}
            >
              <Ionicons name={me === i ? 'radio-button-on' : 'radio-button-off'} size={22} color={me === i ? colors.primary : colors.textMuted} />
              <Text style={[styles.optionText, { color: colors.text }]} numberOfLines={1}>
                {p.name}
              </Text>
              <Text style={[styles.hint, { color: colors.textMuted }]}>{num(p.count)}</Text>
            </Pressable>
          ))}
        </View>

        <View style={cardStyle}>
          <Text style={[styles.cardTitle, { color: colors.text }]} accessibilityRole="header">
            {t('wa_import.where')}
          </Text>
          <Pressable onPress={() => setPicking(true)} accessibilityRole="radio" accessibilityState={{ checked: !!chatId }} style={styles.option}>
            <Ionicons name={chatId ? 'radio-button-on' : 'radio-button-off'} size={22} color={chatId ? colors.primary : colors.textMuted} />
            <View style={styles.grow}>
              <Text style={[styles.optionText, { color: colors.text }]}>{t('wa_import.where_chat')}</Text>
              <Text style={[styles.hint, { color: chat ? colors.primary : colors.textSecondary }]} numberOfLines={1}>
                {chat
                  ? displayChatName(chat, t('chats.saved_messages'), 'Chat')
                  : t(kind === 'group' ? 'wa_import.where_group_hint' : 'wa_import.where_chat_hint')}
              </Text>
              {chat && !chat.is_self ? (
                <Text style={[styles.hint, { color: colors.textSecondary }]}>{t(kind !== 'group' ? 'wa_import.where_ask' : runsIt ? 'wa_import.where_admin' : 'wa_import.where_ask_group')}</Text>
              ) : null}
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
          <Pressable onPress={() => setChatId(null)} accessibilityRole="radio" accessibilityState={{ checked: !chatId }} style={styles.option}>
            <Ionicons name={chatId ? 'radio-button-off' : 'radio-button-on'} size={22} color={chatId ? colors.textMuted : colors.primary} />
            <View style={styles.grow}>
              <Text style={[styles.optionText, { color: colors.text }]}>{t('wa_import.where_archive')}</Text>
              <Text style={[styles.hint, { color: colors.textSecondary }]}>{t('wa_import.where_archive_hint')}</Text>
            </View>
          </Pressable>
        </View>

        {kind === 'group' && members.length > 0 ? (
          <View style={cardStyle}>
            <Text style={[styles.cardTitle, { color: colors.text }]} accessibilityRole="header">
              {t('wa_import.members')}
            </Text>
            <Text style={[styles.hint, { color: colors.textSecondary }]}>{t('wa_import.members_hint')}</Text>
            {names.map((name, i) => {
              if (i === me) return null;
              const member = members.find((m) => m.id === memberOf(i));
              return (
                <Pressable key={name} onPress={() => setMatching(i)} accessibilityRole="button" style={styles.option}>
                  <Text style={[styles.optionText, styles.grow, { color: colors.text }]} numberOfLines={1}>
                    {name}
                  </Text>
                  <Text style={[styles.hint, styles.member, { color: member ? colors.primary : colors.textMuted }]} numberOfLines={1}>
                    {member ? member.name : t('wa_import.member_none')}
                  </Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <PrimaryButton label={t('wa_import.start')} onPress={() => void start()} disabled={me === null} loading={busy && !plan} />
      </ScrollView>
      <AskSheet
        ask={plan?.ask ?? null}
        to={chat ? displayChatName(chat, t('chats.saved_messages'), 'Chat') : ''}
        nameOf={askNames}
        busy={busy}
        onSend={() => void confirm()}
        onClose={() => !busy && setPlan(null)}
      />

      <ForwardPicker
        count={picking ? 1 : 0}
        only={kind}
        title={t(kind === 'group' ? 'wa_import.pick_group' : 'wa_import.pick_chat')}
        onClose={() => setPicking(false)}
        onPick={(to) => {
          setPicking(false);
          if (to !== chatId) setSaid({});
          setChatId(to);
        }}
      />
      <MemberSheet
        name={matching === null ? null : names[matching]}
        members={members}
        selected={matching === null ? undefined : memberOf(matching)}
        onPick={(userId) => {
          if (matching !== null) setSaid((prev) => ({ ...prev, [matching]: userId }));
          setMatching(null);
        }}
        onClose={() => setMatching(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { ...Typography.h3, flex: 1 },
  scroll: { padding: Spacing.lg, paddingBottom: Spacing.xxxl, gap: Spacing.lg },
  reading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.lg },
  busy: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: Radii.lg, padding: Spacing.lg, gap: Spacing.md },
  cardTitle: { ...Typography.bodyStrong },
  lead: { alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.sm },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.lg,
    borderRadius: Radii.pill,
    marginBottom: Spacing.sm,
  },
  leadTitle: { ...Typography.h3, textAlign: 'center' },
  centre: { textAlign: 'center' },
  body: { ...Typography.body, fontSize: 15, lineHeight: 21 },
  hint: { ...Typography.caption },
  micro: { ...Typography.micro },
  grow: { flex: 1 },
  noticeRow: { flexDirection: 'row', gap: Spacing.md },
  noticeBody: { marginTop: 2 },
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  itemMain: { flex: 1, flexDirection: 'row', gap: Spacing.md },
  badge: { width: 40, height: 40, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  itemTitle: { ...Typography.body, fontSize: 15, fontWeight: '600' },
  state: { gap: 4, marginTop: 4 },
  stateTop: { alignItems: 'flex-start' },
  /** Level with the first line when there are more. */
  stateIcon: { marginTop: 2 },
  stateRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  bar: { height: 4, borderRadius: 2 },
  foundTitle: { ...Typography.h3 },
  kinds: { flexDirection: 'row', gap: Spacing.sm },
  kind: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  kindText: { fontWeight: '600' },
  option: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 40 },
  optionText: { ...Typography.body, fontSize: 15, flexShrink: 1, flexGrow: 1 },
  member: { maxWidth: '50%' },
});
