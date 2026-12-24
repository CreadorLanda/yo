import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CALL_RED } from '@/components/call/call-ui';
import { LiveBackdrop, useLiveLook } from '@/components/live/live-parts';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { Palette, Radii, Spacing, Typography } from '@/constants/theme';
import { declineCall } from '@/data/api/calls';
import { useChat } from '@/data/chat-store';
import { cancelRing, dismissIncoming, useIncomingCall } from '@/data/incoming-call';
import { t } from '@/i18n';

/**
 * The ringing screen.
 *
 * Mounted once in the root layout, like the dialog host: a call arrives while
 * whatever screen happens to be on top, and it has to cover it. Before this,
 * the `call.incoming` event reached the app and nothing listened — the call
 * existed on the server and the other phone stayed silent.
 *
 * Answering routes with `incoming=1`, which is what stops this phone asking
 * the server to ring everyone all over again.
 */
export function IncomingCallHost() {
  const call = useIncomingCall();
  const look = useLiveLook(false);
  const chat = useChat(call?.chatId);

  // A pulse rather than a ringtone. A sound needs an audio session, which
  // would fight the one the call screen starts a moment later.
  useEffect(() => {
    if (!call) return;
    const beat = setInterval(() => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    }, 1800);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    return () => clearInterval(beat);
  }, [call]);

  if (!call) return null;

  const answer = () => {
    const { chatId, mode } = call;
    dismissIncoming();
    cancelRing(chatId);
    router.push(`/call/${chatId}?mode=${mode}&incoming=1`);
  };

  /**
   * Say no, out loud.
   *
   * The button only closed this screen. `declineCall` existed and nothing
   * called it, so no refusal was ever recorded — eight participations in
   * production, not one of them declined. Every "no" read as "missed", and
   * the caller waited out the full ring for someone who had already answered.
   *
   * Not awaited: refusing must not wait on the network, and the screen closing
   * is the part the person is looking at.
   */
  const decline = () => {
    const { chatId } = call;
    cancelRing(chatId);
    void declineCall(chatId).catch(() => {});
    dismissIncoming();
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={decline}>
      <LiveBackdrop />
      <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
        <View style={styles.who}>
          <Avatar
            uri={chat?.type === 'group' ? undefined : chat?.avatar_url}
            id={call.callerId}
            username={call.callerName}
            size={132}
          />
          <Text style={[styles.name, { color: look.text }]} numberOfLines={1}>
            {call.callerName || t('call.someone')}
          </Text>
          <Text style={[styles.sub, { color: look.soft }]}>
            {call.mode === 'video' ? t('call.incoming_video') : t('call.incoming_voice')}
          </Text>
        </View>

        <View style={styles.actions}>
          <View style={styles.action}>
            <Pressable
              onPress={decline}
              style={({ pressed }) => [styles.circle, styles.decline, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={t('call.decline')}
            >
              <Ionicons
                name="call"
                size={28}
                color={look.liveInk}
                style={{ transform: [{ rotate: '135deg' }] }}
              />
            </Pressable>
            <Text style={[styles.actionLabel, { color: look.soft }]}>{t('call.decline')}</Text>
          </View>

          <View style={styles.action}>
            <Pressable
              onPress={answer}
              style={({ pressed }) => [styles.circle, styles.accept, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={t('call.answer')}
            >
              <Ionicons name="call" size={28} color={look.liveInk} />
            </Pressable>
            <Text style={[styles.actionLabel, { color: look.soft }]}>{t('call.answer')}</Text>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'space-between' },
  who: { alignItems: 'center', paddingTop: 96, gap: Spacing.md },
  name: { ...Typography.h1, textAlign: 'center' },
  sub: { ...Typography.body },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    paddingBottom: 72,
  },
  action: { alignItems: 'center', gap: Spacing.sm },
  circle: { width: 72, height: 72, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  accept: { backgroundColor: Palette.semantic.success },
  decline: { backgroundColor: CALL_RED },
  pressed: { opacity: 0.8 },
  actionLabel: { ...Typography.caption },
});
