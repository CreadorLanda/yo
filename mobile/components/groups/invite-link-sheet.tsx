import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SheetGlass } from '@/components/ui/sheet-glass';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import {
  createGroupInvite,
  listGroupInvites,
  revokeGroupInvite,
  type GroupInviteDTO,
} from '@/data/api/groups';
import { appAlert } from '@/data/dialog-store';
import {
  currentInvite,
  DEFAULT_INVITE_TTL,
  INVITE_TTLS,
  inviteTtlKey,
  inviteUrl,
  type InviteTTL,
} from '@/data/group-invite';
import { showToast } from '@/data/toast-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * The group's invite link, for admins (#565): make one with an expiry, then
 * copy it, share it out of the app or send it into a chat; revoke it or
 * swap it for a new one.
 */
export function InviteLinkSheet({
  visible,
  groupId,
  groupTitle,
  onClose,
  onSendInChat,
}: {
  visible: boolean;
  groupId: string;
  groupTitle: string;
  onClose: () => void;
  /** Opens a chat picker for the link. */
  onSendInChat: (url: string) => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [invite, setInvite] = useState<GroupInviteDTO | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ttl, setTtl] = useState<InviteTTL>(DEFAULT_INVITE_TTL);

  useEffect(() => {
    if (!visible) return;
    let alive = true;
    setLoading(true);
    listGroupInvites(groupId)
      .then((res) => {
        if (alive) setInvite(currentInvite(res.invites ?? []));
      })
      .catch(() => {
        if (alive) setInvite(null);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [visible, groupId]);

  const failed = () => appAlert(t('chats.action_failed_title'), t('chats.action_failed_body'));

  /** A new link; the one before stops working, so only one is ever out. */
  const makeNew = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (invite) await revokeGroupInvite(groupId, invite.code);
      setInvite(await createGroupInvite(groupId, ttl));
    } catch {
      failed();
    } finally {
      setBusy(false);
    }
  };

  const revoke = async () => {
    if (!invite || busy) return;
    setBusy(true);
    try {
      await revokeGroupInvite(groupId, invite.code);
      setInvite(null);
      showToast(t('group_invite.revoked'), 'success');
    } catch {
      failed();
    } finally {
      setBusy(false);
    }
  };

  const url = invite ? inviteUrl(invite.code) : '';
  const expiry = invite
    ? invite.expires_at
      ? t('group_invite.expires_at', {
          when: new Date(invite.expires_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }),
        })
      : t('group_invite.never_expires')
    : '';

  const actions: { key: string; icon: keyof typeof Ionicons.glyphMap; label: string; run: () => void }[] = [
    {
      key: 'copy',
      icon: 'copy-outline',
      label: t('group_invite.copy'),
      run: () => {
        void Clipboard.setStringAsync(url).then(() => showToast(t('group_invite.copied'), 'success'));
      },
    },
    {
      key: 'share',
      icon: 'share-outline',
      label: t('group_invite.share'),
      run: () => {
        void Share.share({ message: t('group_invite.share_message', { group: groupTitle, link: url }) }).catch(() => {});
      },
    },
    { key: 'send', icon: 'paper-plane-outline', label: t('group_invite.send_in_chat'), run: () => onSendInChat(url) },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.scrim} onPress={onClose}>
        <View style={styles.bottom}>
          <Pressable style={[styles.sheet, { paddingBottom: Spacing.xl + insets.bottom }]} onPress={() => {}}>
            <SheetGlass color={colors.surface} />
            <View style={[styles.grabber, { backgroundColor: colors.border }]} />
            <Text style={[styles.title, { color: colors.text }]}>{t('group_invite.title')}</Text>
            <Text style={[styles.hint, { color: colors.textSecondary }]}>{t('group_invite.hint')}</Text>

            {loading ? (
              <ActivityIndicator color={colors.primary} style={styles.loader} />
            ) : invite ? (
              <>
                <View style={[styles.linkBox, { backgroundColor: colors.surfaceMuted }]}>
                  <Ionicons name="link" size={18} color={colors.primary} />
                  <Text selectable style={[styles.link, { color: colors.text }]} numberOfLines={2}>
                    {url}
                  </Text>
                </View>
                <Text style={[styles.meta, { color: colors.textMuted }]}>
                  {expiry} · {t('group_invite.uses', { count: invite.uses })}
                </Text>
                <View style={styles.actions}>
                  {actions.map((a) => (
                    <Pressable
                      key={a.key}
                      onPress={a.run}
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        styles.action,
                        { backgroundColor: colors.surfaceMuted },
                        pressed && { opacity: 0.7 },
                      ]}
                    >
                      <Ionicons name={a.icon} size={20} color={colors.primary} />
                      <Text style={[styles.actionLabel, { color: colors.text }]} numberOfLines={1}>
                        {a.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : (
              <Text style={[styles.meta, { color: colors.textMuted }]}>{t('group_invite.none')}</Text>
            )}

            <Text style={[styles.section, { color: colors.textSecondary }]}>{t('group_invite.expiry_label')}</Text>
            <View style={styles.chips}>
              {INVITE_TTLS.map((v) => (
                <Pressable
                  key={v}
                  onPress={() => setTtl(v)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: ttl === v }}
                  style={[
                    styles.chip,
                    { borderColor: ttl === v ? colors.primary : colors.border },
                    ttl === v && { backgroundColor: colors.primary },
                  ]}
                >
                  <Text style={[styles.chipLabel, { color: ttl === v ? colors.onPrimary : colors.text }]}>
                    {t(inviteTtlKey(v))}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Pressable
              onPress={makeNew}
              disabled={busy || loading}
              accessibilityRole="button"
              style={[styles.primary, { backgroundColor: colors.primary }, (busy || loading) && { opacity: 0.7 }]}
            >
              <Text style={[styles.primaryLabel, { color: colors.onPrimary }]}>
                {invite ? t('group_invite.new_link') : t('group_invite.create')}
              </Text>
            </Pressable>
            {invite ? (
              <Pressable onPress={revoke} disabled={busy} accessibilityRole="button" style={styles.secondary}>
                <Text style={[styles.primaryLabel, { color: colors.danger }]}>{t('group_invite.revoke')}</Text>
              </Pressable>
            ) : null}
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  bottom: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    padding: Spacing.lg,
    gap: Spacing.sm,
    overflow: 'hidden',
  },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: Spacing.sm },
  title: { ...Typography.h3 },
  hint: { ...Typography.caption },
  loader: { marginVertical: Spacing.lg },
  linkBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radii.lg,
    marginTop: Spacing.xs,
  },
  link: { ...Typography.bodyStrong, flex: 1 },
  meta: { ...Typography.caption },
  actions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.xs },
  action: { flex: 1, alignItems: 'center', gap: Spacing.xs, paddingVertical: Spacing.md, borderRadius: Radii.lg },
  actionLabel: { ...Typography.caption },
  section: { ...Typography.caption, marginTop: Spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: { borderWidth: 1, borderRadius: Radii.pill, paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs },
  chipLabel: { ...Typography.caption },
  primary: { minHeight: 48, borderRadius: Radii.lg, alignItems: 'center', justifyContent: 'center', marginTop: Spacing.sm },
  secondary: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  primaryLabel: { ...Typography.bodyStrong },
});
