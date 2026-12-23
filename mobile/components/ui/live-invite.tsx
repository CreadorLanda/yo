import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LiveBackdrop, useLiveLook } from '@/components/live/live-parts';
import { Avatar } from '@/components/ui/avatar';
import { SheetGlass } from '@/components/ui/sheet-glass';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { respondLive } from '@/data/api/lives';
import { dismissLiveInvite, useLiveInvite } from '@/data/live-room';
import { t } from '@/i18n';

/**
 * Invitations into a live, mounted once in the root layout like the ringing
 * screen.
 *
 * A joint live rings: the other person in the chat is being asked to host,
 * which is a call in all but name. "Not now" is recorded, but it is not a
 * refusal for good; the seat stays theirs and the chat shows the live running.
 *
 * An invitation to watch is a nudge, so it is a banner that goes away on its
 * own rather than a screen that takes over.
 */
export function LiveInviteHost() {
  const invite = useLiveInvite();
  const look = useLiveLook();

  useEffect(() => {
    if (!invite) return;
    if (invite.kind === 'cohost') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      const beat = setInterval(() => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      }, 1800);
      return () => clearInterval(beat);
    }
    const gone = setTimeout(dismissLiveInvite, 12000);
    return () => clearTimeout(gone);
  }, [invite]);

  if (!invite) return null;
  const { live } = invite;
  const host = live.host_name || t('call.someone');

  const open = () => {
    dismissLiveInvite();
    router.push(`/live/${live.id}`);
  };

  if (invite.kind === 'watch') {
    return (
      <SafeAreaView style={styles.bannerWrap} edges={['top']} pointerEvents="box-none">
        <View style={[styles.banner, { borderColor: look.line }]}>
          <SheetGlass color={look.sheet} />
          <Avatar uri={live.host_avatar} id={live.host_id} username={host} size={36} />
          <Text style={[styles.bannerText, { color: look.text }]} numberOfLines={2}>
            {t('live.watch_invite', { name: invite.by || host })}
          </Text>
          <Pressable onPress={open} style={[styles.bannerBtn, { backgroundColor: look.main }]} accessibilityRole="button">
            <Text style={[styles.bannerBtnText, { color: look.mainInk }]}>{t('live.watch')}</Text>
          </Pressable>
          <Pressable
            onPress={dismissLiveInvite}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
          >
            <Ionicons name="close" size={18} color={look.soft} />
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const notNow = () => {
    void respondLive(live.id, false).catch(() => {});
    dismissLiveInvite();
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={notNow}>
      <LiveBackdrop />
      <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
        <View style={styles.who}>
          <View style={[styles.ring, { borderColor: look.live }]}>
            <Avatar uri={live.host_avatar} id={live.host_id} username={host} size={128} />
            <View style={[styles.badge, { backgroundColor: look.live }]}>
              <Text style={[styles.badgeText, { color: look.liveInk }]}>{t('live.badge')}</Text>
            </View>
          </View>
          <Text style={[styles.name, { color: look.text }]} numberOfLines={2}>
            {t('live.cohost_invite_title', { name: host })}
          </Text>
          {live.title ? (
            <Text style={[styles.title, { color: look.text }]} numberOfLines={2}>
              {live.title}
            </Text>
          ) : null}
          <Text style={[styles.sub, { color: look.soft }]}>{t('live.cohost_invite_body')}</Text>
        </View>

        <View style={styles.actions}>
          <View style={styles.action}>
            <Pressable
              onPress={notNow}
              style={({ pressed }) => [styles.circle, { backgroundColor: look.chipOn }, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={t('live.not_now')}
            >
              <Ionicons name="close" size={30} color={look.text} />
            </Pressable>
            <Text style={[styles.actionLabel, { color: look.soft }]}>{t('live.not_now')}</Text>
          </View>
          <View style={styles.action}>
            <Pressable
              onPress={open}
              style={({ pressed }) => [styles.circle, { backgroundColor: look.live }, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={t('live.join')}
            >
              <Ionicons name="radio" size={28} color={look.liveInk} />
            </Pressable>
            <Text style={[styles.actionLabel, { color: look.soft }]}>{t('live.join')}</Text>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'space-between' },
  who: { alignItems: 'center', paddingTop: 96, paddingHorizontal: Spacing.xl, gap: Spacing.md },
  ring: {
    width: 148,
    height: 148,
    borderRadius: Radii.pill,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  badge: {
    position: 'absolute',
    bottom: -10,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeText: { ...Typography.micro, fontWeight: '700' },
  name: { ...Typography.h2, textAlign: 'center' },
  title: { ...Typography.body, textAlign: 'center' },
  sub: { ...Typography.callout, textAlign: 'center' },
  actions: { flexDirection: 'row', justifyContent: 'space-evenly', paddingBottom: 72 },
  action: { alignItems: 'center', gap: Spacing.sm },
  circle: { width: 72, height: 72, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8 },
  actionLabel: { ...Typography.caption },

  bannerWrap: { position: 'absolute', top: 0, left: 0, right: 0 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.md,
    marginTop: Spacing.sm,
    paddingLeft: Spacing.md,
    paddingRight: Spacing.sm,
    paddingVertical: Spacing.sm,
    minHeight: 60,
    borderRadius: Radii.xl,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  bannerText: { ...Typography.callout, flex: 1 },
  bannerBtn: {
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  bannerBtnText: { ...Typography.label },
});
