import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { PlaySheet, TableButton } from '@/components/play/bits';
import { playError } from '@/components/play/consent';
import { AccessPicker } from '@/components/play/new-table-sheet';
import { addFriend, Friends, ReportSheet, Request } from '@/components/play/table-sheets';
import { useTable, useTableStyles } from '@/components/play/table-theme';
import { seatColor } from '@/components/web-games/table-pill';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { changeSeat, patchTable, removePerson, setPersonMedia, type PlayPerson, type WebTable, type WebTableCard } from '@/data/api/play';
import { block } from '@/data/block-store';
import { appAlert } from '@/data/dialog-store';
import { firstName } from '@/data/play-model';
import type { TableColors } from '@/data/play-theme';
import { cardDoor, freeSeat, seated, type Someone } from '@/data/web-games/table-look';
import { showToast } from '@/data/toast-store';
import { t } from '@/i18n';

const fail = (e: unknown) => showToast(playError(e), 'error');
const nameOf = (p: { name: string; username: string }) => p.name || p.username;

/** Everybody at the table of a game, and what can be done about each. What is in the game stays in the game: here are the seats and the people. */
export function TablePeople({ table, people, me, visible, voice, onClose, onGone, onInvite, onLeave }: {
  table: WebTable;
  people: readonly Someone[];
  me: string;
  visible: boolean;
  /** People can be heard at it. */
  voice: boolean;
  onClose: () => void;
  onGone: () => void;
  onInvite: () => void;
  onLeave: () => void;
}) {
  const styles = useTableStyles(make);
  const c = useTable();
  const [open, setOpen] = useState<string | null>(null);
  const [reporting, setReporting] = useState<PlayPerson | null>(null);
  const [busy, setBusy] = useState(false);
  const own = table.origin === 'table';
  const runs = table.host_id === me && own;
  const mine = people.find((p) => p.mine);
  const free = freeSeat(table);
  const close = () => {
    setOpen(null);
    setReporting(null);
    onClose();
  };
  const seat = async (change: Parameters<typeof changeSeat>[1]) => {
    setBusy(true);
    try {
      await changeSeat(table.id, change);
      setOpen(null);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };
  // A dialog opens under a sheet on an iPhone: this one closes first.
  const sure = (title: string, body: string, yes: string, act: () => void) => {
    close();
    appAlert(title, body, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: yes, style: 'destructive', onPress: act },
    ]);
  };

  if (reporting) return <ReportSheet table={table} person={reporting} visible={visible} onClose={close} />;
  return (
    <PlaySheet visible={visible} onClose={close} onGone={onGone} title={t('play.at_the_table')} note={t(table.origin === 'live' ? 'webgames.live_open' : voice ? 'webgames.sealed_voice' : 'webgames.sealed')}>
      {table.requests.map((r) => (
        <Request key={r.user_id} table={table} asker={r} />
      ))}
      {people.map(({ person: p, seat: at, here, mine: isMe }) => {
        const expanded = open === p.user_id;
        const name = nameOf(p);
        return (
          <View key={p.user_id}>
            <Pressable
              onPress={() => setOpen(expanded ? null : p.user_id)}
              disabled={isMe}
              style={styles.person}
              accessibilityRole={isMe ? undefined : 'button'}
              aria-expanded={isMe ? undefined : expanded}
            >
              <View style={[styles.ring, { borderColor: at === null ? 'transparent' : seatColor(at) }, !here && styles.gone]}>
                <Avatar uri={p.avatar} id={p.user_id} username={p.username} size={40} />
              </View>
              <View style={styles.fill}>
                <Text style={styles.name} numberOfLines={1}>{isMe ? t('play.you') : name}</Text>
                <Text style={styles.sub} numberOfLines={2}>
                  {!here ? t('webgames.kept_seat') : t(at === null ? 'webgames.watches' : 'webgames.plays')}
                  {own && p.user_id === table.host_id ? ` · ${t('play.host')}` : ''}
                </Text>
              </View>
              {isMe ? null : <Ionicons name={expanded ? 'chevron-up' : 'ellipsis-horizontal'} size={18} color={c.soft} />}
            </Pressable>
            {isMe && own ? (
              <View style={styles.actions}>
                {at === null && free ? <TableButton small tone="main" icon="game-controller-outline" label={t('webgames.take_seat')} busy={busy} onPress={() => void seat({ play: true })} /> : null}
                {at !== null && people.length > 1 ? <TableButton small icon="eye-outline" label={t('webgames.only_watch')} busy={busy} onPress={() => void seat({ play: false })} /> : null}
              </View>
            ) : null}
            {expanded ? (
              <View style={styles.actions}>
                {mine && mine.seat !== null && at === null ? (
                  <TableButton small icon="swap-horizontal-outline" label={t('webgames.give_seat')} busy={busy} onPress={() => void seat({ play: false, to: p.user_id })} />
                ) : null}
                {p.friend ? null : <TableButton small icon="person-add-outline" label={t('play.add_friend', { name })} onPress={() => void addFriend(p)} />}
                {runs && voice && at !== null ? (
                  <TableButton
                    small
                    icon={p.media_ok ? 'mic-off-outline' : 'mic-outline'}
                    label={t(p.media_ok ? 'play.mute' : 'play.let_speak')}
                    onPress={() => void setPersonMedia(table.id, p.user_id, !p.media_ok).catch(fail)}
                  />
                ) : null}
                <TableButton small icon="flag-outline" label={t('play.report')} onPress={() => setReporting(p)} />
                <TableButton
                  small
                  icon="ban-outline"
                  label={t('webgames.block')}
                  onPress={() =>
                    sure(t('webgames.block_title', { name }), t(runs ? 'webgames.block_body_host' : 'webgames.block_body'), t('webgames.block'), () => {
                      void block(p.user_id)
                        .then(() => (runs ? removePerson(table.id, p.user_id) : onLeave()))
                        .catch(fail);
                    })
                  }
                />
                {runs ? (
                  <TableButton
                    small
                    tone="danger"
                    label={t('play.remove')}
                    onPress={() => sure(t('play.remove_title', { name }), t('play.remove_body'), t('play.remove'), () => void removePerson(table.id, p.user_id).catch(fail))}
                  />
                ) : null}
              </View>
            ) : null}
          </View>
        );
      })}
      {own || table.origin === 'match' ? (
        <View style={styles.ways}>
          {own ? <TableButton icon="person-add-outline" label={t('play.invite')} onPress={onInvite} /> : null}
          <TableButton icon="exit-outline" label={t('webgames.leave_table')} onPress={onLeave} />
        </View>
      ) : null}
    </PlaySheet>
  );
}

/** Calls somebody to the table that is open: who may come in, for whoever opened it, and friends by name. */
export function TableInvite({ table, me, visible, onClose, onGone, onInvited }: { table: WebTable; me: string; visible: boolean; onClose: () => void; onGone?: () => void; onInvited: () => void }) {
  const styles = useTableStyles(make);
  return (
    <PlaySheet visible={visible} onClose={onClose} onGone={onGone} title={t('play.invite')}>
      {table.host_id === me ? (
        <View style={styles.block}>
          <AccessPicker value={table.access} fromChat={table.from_chat} onChange={(access) => void patchTable(table.id, { access }).catch(fail)} />
        </View>
      ) : null}
      <Friends table={table} onInvited={onInvited} />
    </PlaySheet>
  );
}

export type With = 'chat' | 'friends' | 'anyone' | { table: string; watch: boolean };

/**
 * With whom, when a game wants to be played with others. It is the app that asks
 * and never the game, which is told nothing of who there is to choose from.
 */
export function WithWhom({ name, test, chat, table, me, busy, visible, onPick, onClose, onGone }: {
  /** The game. */
  name: string;
  /** The version on the screen is under test. */
  test: boolean;
  /** The chat it was opened in, where this person may write. */
  chat?: { title: string; avatar?: string; id: string; group: boolean };
  /** A table of this game that is open in that chat already. */
  table?: WebTableCard;
  me: string;
  busy: With | null;
  visible: boolean;
  onPick: (who: With) => void;
  onClose: () => void;
  onGone: () => void;
}) {
  const c = useTable();
  const door = table ? cardDoor(table) : 'no';
  const others = (table?.people ?? []).filter((p) => p.user_id !== me);
  const lead = others[0];
  return (
    <PlaySheet visible={visible} onClose={onClose} onGone={onGone} title={t('webgames.with_whom')} note={t(test ? 'webgames.with_whom_test' : 'webgames.with_whom_note', { name })}>
      {table && lead && (door === 'join' || door === 'watch' || door === 'in') ? (
        <Way
          picture={<Avatar uri={lead.avatar} id={lead.user_id} username={lead.username} size={44} />}
          title={t('play.table_of', { name: firstName(lead) })}
          line={t(door === 'watch' ? 'webgames.full_watch' : 'play.at_table', { count: seated(table), max: table.web.seats })}
          icon={door === 'watch' ? 'eye-outline' : 'enter-outline'}
          strong
          busy={busy !== null && typeof busy === 'object'}
          disabled={busy !== null}
          onPress={() => onPick({ table: table.id, watch: door === 'watch' })}
        />
      ) : null}
      {chat && !(table && door === 'join') ? (
        <Way
          picture={<Avatar uri={chat.avatar} id={chat.id} username={chat.title} size={44} />}
          title={chat.title}
          line={t(chat.group ? 'webgames.with_group' : 'webgames.with_person')}
          icon="paper-plane-outline"
          strong={!table}
          busy={busy === 'chat'}
          disabled={busy !== null}
          onPress={() => onPick('chat')}
        />
      ) : null}
      <Way
        picture={
          <View style={[styles.round, { backgroundColor: c.quiet }]}>
            <Ionicons name="people-outline" size={22} color={c.text} />
          </View>
        }
        title={t('webgames.with_friends')}
        line={t('webgames.with_friends_line')}
        icon="chevron-forward"
        strong={!table && !chat}
        busy={busy === 'friends'}
        disabled={busy !== null}
        onPress={() => onPick('friends')}
      />
      {/* Not for a version under test: whoever is not in the test cannot open it. */}
      {test ? null : (
        <Way
          picture={
            <View style={[styles.round, { backgroundColor: c.quiet }]}>
              <Ionicons name="shuffle-outline" size={22} color={c.text} />
            </View>
          }
          title={t('webgames.with_anyone')}
          line={t('webgames.with_anyone_line')}
          icon="chevron-forward"
          strong={false}
          busy={busy === 'anyone'}
          disabled={busy !== null}
          onPress={() => onPick('anyone')}
        />
      )}
    </PlaySheet>
  );
}

function Way({ picture, title, line, icon, strong, busy, disabled, onPress }: {
  picture: ReactNode;
  title: string;
  line: string;
  icon: keyof typeof Ionicons.glyphMap;
  /** The one that most people want. */
  strong: boolean;
  busy: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const c = useTable();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${line}`}
      aria-busy={busy}
      style={({ pressed }) => [styles.way, { backgroundColor: c.pane }, pressed && styles.pressed, disabled && !busy && styles.waits]}
    >
      {picture}
      <View style={styles.fill}>
        <Text style={[Typography.bodyStrong, { color: c.text }]} numberOfLines={2}>{title}</Text>
        <Text style={[Typography.caption, { color: c.soft }]}>{line}</Text>
      </View>
      <View style={[styles.go, { backgroundColor: strong ? c.main : c.quiet }]}>
        {busy ? <ActivityIndicator size="small" color={strong ? c.mainInk : c.text} /> : <Ionicons name={icon} size={18} color={strong ? c.mainInk : c.text} />}
      </View>
    </Pressable>
  );
}

const make = (c: TableColors) => StyleSheet.create({
  person: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 60 },
  ring: { borderWidth: 2.5, borderRadius: Radii.pill, padding: 2 },
  gone: { opacity: 0.45, borderStyle: 'dashed' },
  fill: { flex: 1 },
  name: { ...Typography.bodyStrong, color: c.text },
  sub: { ...Typography.caption, color: c.soft },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, paddingBottom: Spacing.md },
  ways: { gap: Spacing.sm, marginTop: Spacing.md },
  block: { marginBottom: Spacing.lg },
});

const styles = StyleSheet.create({
  fill: { flex: 1, gap: 1 },
  way: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, borderRadius: Radii.lg, padding: Spacing.md, marginBottom: Spacing.sm, minHeight: 68 },
  round: { width: 44, height: 44, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  go: { width: Sizes.hitTarget, height: 36, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8 },
  waits: { opacity: 0.5 },
});
