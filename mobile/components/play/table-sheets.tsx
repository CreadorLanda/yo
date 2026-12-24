import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { PlaySheet, TableButton } from '@/components/play/bits';
import { playError } from '@/components/play/consent';
import { Avatar } from '@/components/ui/avatar';
import { Floating, useTable, useTableStyles } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import {
  answerRequest,
  inviteToTable,
  patchTable,
  removePerson,
  reportPerson,
  setPersonMedia,
  type PlayPerson,
  type PlayReportReason,
  type PlayTable,
  type TableAccess,
} from '@/data/api/play';
import { createChat } from '@/data/api/messages';
import { createStory } from '@/data/api/stories';
import { useChats } from '@/data/chat-store';
import { appAlert } from '@/data/dialog-store';
import { gameNameKey, playersOf } from '@/data/play-model';
import type { TableColors } from '@/data/play-theme';
import { buildPlayCaption } from '@/data/story-composition';
import { prependStoryFromDTO } from '@/data/story-store';
import { showToast } from '@/data/toast-store';
import { t } from '@/i18n';

const fail = (e: unknown) => showToast(playError(e), 'error');
const nameOf = (p: { name: string; username: string }) => p.name || p.username;

/** Everyone here, who wants in, and what can be done about each. */
export function PeopleSheet({ table, me, visible, onClose, onInvite }: { table: PlayTable; me: string; visible: boolean; onClose: () => void; onInvite: () => void }) {
  const styles = useTableStyles(make);
  const c = useTable();
  const [open, setOpen] = useState<string | null>(null);
  const [reporting, setReporting] = useState<PlayPerson | null>(null);
  const host = table.host_id === me;
  const playing = table.status === 'playing' ? playersOf(table) : [];
  const own = table.origin === 'table';
  const close = () => {
    setOpen(null);
    setReporting(null);
    onClose();
  };

  if (reporting) {
    return <ReportSheet table={table} person={reporting} visible={visible} onClose={close} />;
  }
  return (
    <PlaySheet visible={visible} onClose={close} title={t('play.at_the_table')}>
      {table.requests.map((r) => (
        <Request key={r.user_id} table={table} asker={r} />
      ))}
      {table.people.map((p) => {
        const mine = p.user_id === me;
        const expanded = open === p.user_id;
        return (
          <View key={p.user_id}>
            <Pressable
              onPress={() => setOpen(expanded ? null : p.user_id)}
              disabled={mine}
              style={styles.person}
              accessibilityRole={mine ? undefined : 'button'}
              aria-expanded={expanded}
            >
              <Avatar uri={p.avatar} id={p.user_id} username={p.username} size={44} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>{mine ? t('play.you') : nameOf(p)}</Text>
                <Text style={styles.sub} numberOfLines={1}>
                  {[
                    own && p.user_id === table.host_id ? t('play.host') : '',
                    table.status === 'playing' && !playing.includes(p.user_id) ? t('play.watching') : '',
                    p.username ? `@${p.username}` : '',
                  ].filter(Boolean).join(' · ')}
                </Text>
              </View>
              {p.wins > 0 ? (
                <View style={styles.wins}>
                  <Ionicons name="trophy" size={14} color={c.win} />
                  <Text style={styles.name}>{p.wins}</Text>
                </View>
              ) : null}
              {mine ? null : <Ionicons name={expanded ? 'chevron-up' : 'ellipsis-horizontal'} size={18} color={c.soft} />}
            </Pressable>
            {expanded ? (
              <View style={styles.personActions}>
                {p.friend ? null : (
                  <TableButton small icon="person-add-outline" label={t('play.add_friend', { name: nameOf(p) })} onPress={() => void addFriend(p)} />
                )}
                {host && own ? (
                  <TableButton
                    small
                    icon={p.media_ok ? 'mic-off-outline' : 'mic-outline'}
                    label={t(p.media_ok ? 'play.mute' : 'play.let_speak')}
                    onPress={() => void setPersonMedia(table.id, p.user_id, !p.media_ok).catch(fail)}
                  />
                ) : null}
                <TableButton small icon="flag-outline" label={t('play.report')} onPress={() => setReporting(p)} />
                {host && own ? (
                  <TableButton
                    small
                    tone="danger"
                    label={t('play.remove')}
                    onPress={() => {
                      // The dialog opens under a sheet on iOS: close this first.
                      close();
                      appAlert(t('play.remove_title', { name: nameOf(p) }), t('play.remove_body'), [
                        { text: t('common.cancel'), style: 'cancel' },
                        { text: t('play.remove'), style: 'destructive', onPress: () => void removePerson(table.id, p.user_id).catch(fail) },
                      ]);
                    }}
                  />
                ) : null}
              </View>
            ) : null}
          </View>
        );
      })}
      {own ? (
        <View style={{ marginTop: Spacing.md }}>
          <TableButton icon="person-add-outline" label={t('play.invite')} onPress={onInvite} />
        </View>
      ) : null}
      <Text style={styles.foot}>{t('play.not_e2ee')}</Text>
    </PlaySheet>
  );
}

export async function addFriend(p: { user_id: string }): Promise<boolean> {
  try {
    await createChat(p.user_id);
    showToast(t('play.friend_asked'), 'success');
    return true;
  } catch (e) {
    fail(e);
    return false;
  }
}

/** Someone at the door, for the host to answer: in the list, or `loose` over the game. */
export function Request({ table, asker, loose }: { table: PlayTable; asker: PlayTable['requests'][number]; loose?: boolean }) {
  const styles = useTableStyles(make);
  const c = useTable();
  const [busy, setBusy] = useState(false);
  const answer = async (yes: boolean) => {
    setBusy(true);
    try {
      await answerRequest(table.id, asker.user_id, yes);
    } catch (e) {
      fail(e);
      setBusy(false);
    }
  };
  const Box = loose ? Floating : View;
  return (
    <Box style={[styles.request, loose ? null : styles.listed]}>
      <Avatar uri={asker.avatar} id={asker.user_id} username={asker.username} size={40} />
      <Text style={[styles.name, { flex: 1 }]} numberOfLines={2}>{t('play.wants_in', { name: nameOf(asker) })}</Text>
      <Pressable
        onPress={() => void answer(false)}
        disabled={busy}
        hitSlop={6}
        style={styles.refuse}
        accessibilityRole="button"
        accessibilityLabel={t('play.not_now')}
      >
        <Ionicons name="close" size={20} color={c.text} />
      </Pressable>
      <TableButton small tone="main" label={t('play.let_in')} busy={busy} onPress={() => void answer(true)} />
    </Box>
  );
}

const REASONS: PlayReportReason[] = ['nudity', 'abuse', 'minor', 'cheating', 'spam', 'other'];

function ReportSheet({ table, person, visible, onClose }: { table: PlayTable; person: PlayPerson; visible: boolean; onClose: () => void }) {
  const styles = useTableStyles(make);
  const c = useTable();
  const [busy, setBusy] = useState(false);
  const send = async (reason: PlayReportReason) => {
    setBusy(true);
    try {
      await reportPerson(table.id, person.user_id, reason);
      showToast(t('play.report_done'), 'success');
      onClose();
    } catch (e) {
      fail(e);
      setBusy(false);
    }
  };
  return (
    <PlaySheet visible={visible} onClose={onClose} title={t('play.report_title', { name: nameOf(person) })}>
      {REASONS.map((r) => (
        <Pressable
          key={r}
          onPress={() => void send(r)}
          disabled={busy}
          style={({ pressed }) => [styles.reason, pressed && { opacity: 0.6 }]}
          accessibilityRole="button"
        >
          <Text style={[Typography.body, { color: c.text, flex: 1 }]}>{t(`play.report_${r}`)}</Text>
          <Ionicons name="chevron-forward" size={18} color={c.soft} />
        </Pressable>
      ))}
    </PlaySheet>
  );
}

const ACCESS: TableAccess[] = ['friends', 'ask', 'open'];

/** Fill the table: friends by name, or everyone who sees my story. */
export function InviteSheet({ table, me, visible, onClose }: { table: PlayTable; me: string; visible: boolean; onClose: () => void }) {
  const styles = useTableStyles(make);
  const c = useTable();
  const { chats } = useChats();
  const [asked, setAsked] = useState<string[]>([]);
  const [sharing, setSharing] = useState<'contacts' | 'public' | null>(null);
  const [shared, setShared] = useState(false);
  const host = table.host_id === me;
  const here = new Set(table.people.map((p) => p.user_id));
  const friends = chats
    .filter((c) => c.type === 'direct' && !c.is_self && !c.peer_is_bot && c.peer_user_id && c.status !== 'pending' && !here.has(c.peer_user_id))
    .sort((a, b) => Number(!!b.peer_online) - Number(!!a.peer_online))
    .slice(0, 30);

  const invite = async (user: string) => {
    setAsked((a) => [...a, user]);
    try {
      await inviteToTable(table.id, { user_ids: [user] });
    } catch (e) {
      setAsked((a) => a.filter((x) => x !== user));
      fail(e);
    }
  };
  const share = async (visibility: 'contacts' | 'public') => {
    setSharing(visibility);
    try {
      // Strangers will see it, so they need a way in: asking, at the least.
      if (visibility === 'public' && host && table.access === 'friends') await patchTable(table.id, { access: 'ask' });
      const dto = await createStory({
        kind: 'text',
        accent: '#14121F',
        visibility,
        caption: buildPlayCaption(t('play.share_text', { game: t(gameNameKey(table.game)) }), table.id, table.game),
      });
      prependStoryFromDTO(dto);
      setShared(true);
      showToast(t('play.shared'), 'success');
    } catch (e) {
      fail(e);
    } finally {
      setSharing(null);
    }
  };

  return (
    <PlaySheet visible={visible} onClose={onClose} title={t('play.invite')}>
      {host ? (
        <View style={styles.block}>
          <Text style={styles.heading}>{t('play.who_joins')}</Text>
          <View style={styles.segments}>
            {ACCESS.map((a) => (
              <Pressable
                key={a}
                onPress={() => void patchTable(table.id, { access: a }).catch(fail)}
                style={[styles.segment, a === table.access && { backgroundColor: c.on }]}
                accessibilityRole="radio"
                aria-checked={a === table.access}
              >
                <Text style={[Typography.label, { color: a === table.access ? c.onInk : c.text }]}>{t(`play.access_${a}`)}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.sub}>{t(`play.access_${table.access}_hint`)}</Text>
        </View>
      ) : null}

      <View style={styles.block}>
        <Text style={styles.heading}>{t('play.share_status')}</Text>
        {shared ? (
          <View style={styles.sharedRow}>
            <Ionicons name="checkmark-circle" size={20} color={c.win} />
            <Text style={styles.name}>{t('play.shared')}</Text>
          </View>
        ) : (
          <>
            <View style={styles.pair}>
              {(['contacts', 'public'] as const).map((v) => (
                <View key={v} style={{ flex: 1 }}>
                  <TableButton
                    small
                    icon={v === 'contacts' ? 'people-outline' : 'earth'}
                    label={t(`play.share_${v}`)}
                    busy={sharing === v}
                    disabled={sharing !== null}
                    onPress={() => void share(v)}
                  />
                </View>
              ))}
            </View>
            <Text style={styles.sub}>
              {t(host && table.access === 'friends' ? 'play.share_public_note' : 'play.share_status_hint')}
            </Text>
          </>
        )}
      </View>

      <Text style={styles.heading}>{t('play.invite_friends')}</Text>
      {friends.length === 0 ? <Text style={[styles.sub, { marginTop: Spacing.sm }]}>{t('play.invite_none')}</Text> : null}
      {friends.map((c) => {
        const id = c.peer_user_id!;
        const done = asked.includes(id);
        return (
          <View key={c.id} style={styles.person}>
            <Avatar uri={c.avatar_url} id={id} username={c.peer_username} size={44} />
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={1}>{c.title || c.peer_username}</Text>
              {c.peer_online ? <Text style={styles.sub}>{t('play.online')}</Text> : null}
            </View>
            <TableButton small tone={done ? 'quiet' : 'main'} disabled={done} label={t(done ? 'play.invited' : 'play.invite')} onPress={() => void invite(id)} />
          </View>
        );
      })}
    </PlaySheet>
  );
}

const make = (c: TableColors) => StyleSheet.create({
  person: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 60 },
  personActions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, paddingBottom: Spacing.md },
  name: { ...Typography.bodyStrong, color: c.text },
  sub: { ...Typography.caption, color: c.soft },
  wins: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  foot: { ...Typography.caption, color: c.soft, marginTop: Spacing.lg },
  request: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
  },
  listed: { borderRadius: Radii.lg, backgroundColor: c.quiet, marginBottom: Spacing.sm },
  refuse: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: c.quiet },
  reason: { flexDirection: 'row', alignItems: 'center', minHeight: Sizes.control },
  block: { gap: Spacing.sm, marginBottom: Spacing.xl },
  heading: { ...Typography.h3, color: c.text },
  segments: { flexDirection: 'row', borderRadius: Radii.lg, padding: 3, backgroundColor: c.quiet },
  segment: { flex: 1, minHeight: Sizes.iconButton, alignItems: 'center', justifyContent: 'center', borderRadius: Radii.md },
  pair: { flexDirection: 'row', gap: Spacing.sm },
  sharedRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: 36 },
});
