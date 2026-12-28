import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LiveBackdrop, LiveGround, useLiveLook } from '@/components/live/live-parts';
import { LiveSetupForm } from '@/components/live/live-setup-form';
import { Text } from '@/components/ui/text';
import { Spacing, Typography } from '@/constants/theme';
import { Tips } from '@/components/guide/tips';
import { t } from '@/i18n';

/**
 * Going live from a place: a direct chat (a joint live), a group, a channel.
 *
 *   /live/setup?chat=<id>       a direct chat (joint live) or a group
 *   /live/setup?channel=<id>    a channel
 *
 * A live with no place starts from the camera's LIVE mode instead, which
 * shows the same form over the lens. This screen has no camera of its own.
 */
export default function LiveSetupScreen() {
  const params = useLocalSearchParams<{ chat?: string; channel?: string; title?: string }>();

  const look = useLiveLook(false);

  return (
    <LiveGround picture={false}>
      <View style={styles.root}>
        <LiveBackdrop />
        <StatusBar style={look.dark ? 'light' : 'dark'} />
        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
          <View style={styles.top}>
            <Pressable
              onPress={() => router.back()}
              hitSlop={10}
              style={styles.iconBtn}
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
            >
              <Ionicons name="close" size={24} color={look.text} />
            </Pressable>
            <Text style={[styles.heading, { color: look.text }]}>{t('live.setup_title')}</Text>
            <View style={styles.iconBtn} />
          </View>

          <LiveSetupForm chat={params.chat} channel={params.channel} initialTitle={params.title} />
        </SafeAreaView>
        <Tips screen="live" />
      </View>
    </LiveGround>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    height: 56,
  },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  heading: { ...Typography.h3 },
});
