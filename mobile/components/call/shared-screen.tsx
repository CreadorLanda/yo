import Ionicons from '@expo/vector-icons/Ionicons';
import { VideoTrack, type TrackReference } from '@livekit/react-native';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ControlDock } from '@/components/call/call-ui';
import { LiveGround } from '@/components/live/live-parts';
import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import { iosWindow } from '@/data/call-window';
import { t } from '@/i18n';

/** "Share screen", and while it is on, the way to stop. */
export function ShareScreenButton({ sharing, onPress }: { sharing: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.pill} accessibilityRole="button">
      <Ionicons name={sharing ? 'stop-circle' : 'share-outline'} size={18} color={CameraColors.onStage} />
      <Text style={styles.pillText}>{sharing ? t('call.screen_sharing') : t('call.screen_share')}</Text>
    </Pressable>
  );
}

/**
 * Somebody else is sharing their screen: it is all there is of the call. No
 * camera is drawn, so the screen is as big as the phone allows. A tap brings
 * the controls back.
 */
export function SharedScreen({
  screen,
  status,
  chrome,
  notice,
  panel,
  controls,
  onTap,
  onMinimize,
}: {
  screen: TrackReference;
  status: string;
  chrome: boolean;
  /** The warning of a call that is not encrypted, drawn for a dark ground. */
  notice: ReactNode;
  /** What one of the controls has opened, above them. */
  panel: ReactNode;
  controls: ReactNode;
  onTap: () => void;
  onMinimize: () => void;
}) {
  const name = screen.participant.name || screen.participant.identity;
  return (
    <LiveGround picture>
      <View style={styles.stage}>
        {/* The stage is black, whatever the theme is. */}
        <StatusBar style="light" />
        <Pressable style={StyleSheet.absoluteFill} onPress={onTap} accessibilityLabel={t('call.screen_of', { name })}>
          <VideoTrack trackRef={screen} style={StyleSheet.absoluteFillObject} objectFit="contain" iosPIP={iosWindow(screen)} />
        </Pressable>
        <SafeAreaView style={styles.chrome} edges={['top', 'bottom']} pointerEvents="box-none">
          {chrome ? (
            <View>
              <View style={styles.header}>
                <Pressable onPress={onMinimize} hitSlop={10} style={styles.minimize} accessibilityRole="button" accessibilityLabel={t('call.minimize')}>
                  <Ionicons name="contract-outline" size={22} color={CameraColors.onStage} />
                </Pressable>
                <View style={styles.about}>
                  <Text style={styles.name} numberOfLines={1}>{t('call.screen_of', { name })}</Text>
                  <Text style={styles.time}>{status}</Text>
                </View>
                {/* As wide as the button on the left, so the name stays centred. */}
                <View style={styles.balance} />
              </View>
              {notice}
            </View>
          ) : (
            <View />
          )}
          {chrome ? (
            <View>
              {panel}
              <ControlDock>{controls}</ControlDock>
            </View>
          ) : null}
        </SafeAreaView>
      </View>
    </LiveGround>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, backgroundColor: CameraColors.stage },
  chrome: { flex: 1, justifyContent: 'space-between' },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  minimize: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: CameraColors.scrim },
  balance: { width: 48 },
  about: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Radii.pill,
    backgroundColor: CameraColors.scrim,
  },
  name: { ...Typography.bodyStrong, color: CameraColors.onStage },
  time: { ...Typography.micro, color: CameraColors.onStage, fontVariant: ['tabular-nums'] },
  pill: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: 40,
    marginVertical: Spacing.xs,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radii.pill,
    backgroundColor: CameraColors.scrim,
  },
  pillText: { ...Typography.caption, color: CameraColors.onStage },
});
