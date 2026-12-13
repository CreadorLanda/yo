import Ionicons from '@expo/vector-icons/Ionicons';
import * as ScreenCapture from 'expo-screen-capture';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Modal, Pressable, StatusBar, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CachedImage } from '@/components/ui/cached-image';
import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import { ensureLocal, mediaIdFromURL, useCacheState } from '@/data/media-cache';
import type { Message } from '@/data/mock';
import { t } from '@/i18n';

/** Its own key, so closing this never lifts a block the app lock asked for. */
const CAPTURE_KEY = 'view-once';

/**
 * A view-once message, open.
 *
 * It used to be revealed inline in the thread and stay that way for the rest
 * of the visit, and the chat's photo gallery carried it too, so one view
 * could be looked at as often as you liked. Now it opens here, once per view
 * the server granted, and closing it is the end of that view.
 *
 * While it is on screen, capture is blocked: on Android the window is secure,
 * on iOS screenshots come out blank and a recording sees a cover. If a
 * screenshot happens anyway, it closes and says why. Leaving the app covers it
 * before the system takes its app-switcher snapshot.
 */
export function ViewOnceViewer({ message, onClose }: { message: Message | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const [away, setAway] = useState(AppState.currentState !== 'active');
  const [caught, setCaught] = useState(false);
  const open = !!message;

  useEffect(() => {
    if (!open) return;
    setCaught(false);
    ScreenCapture.preventScreenCaptureAsync(CAPTURE_KEY).catch(() => {});
    const shot = ScreenCapture.addScreenshotListener(() => setCaught(true));
    const app = AppState.addEventListener('change', (s) => setAway(s !== 'active'));
    return () => {
      shot.remove();
      app.remove();
      ScreenCapture.allowScreenCaptureAsync(CAPTURE_KEY).catch(() => {});
    };
  }, [open]);

  if (!message) return null;
  const media = message.media && message.media.type !== 'audio' ? message.media : null;

  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <StatusBar hidden />
      <View style={styles.root}>
        {caught ? (
          <Notice
            icon="camera-outline"
            title={t('chat.view_once_screenshot_title')}
            body={t('chat.view_once_screenshot_body')}
            action={t('common.ok')}
            onAction={onClose}
          />
        ) : (
          <>
            {media?.type === 'video' ? (
              <OnceVideo uri={media.uri} mediaKey={media.key} mime={media.mime} />
            ) : media ? (
              <CachedImage
                url={media.uri}
                mediaKey={media.key}
                mime={media.mime}
                style={StyleSheet.absoluteFill}
                contentFit="contain"
              />
            ) : null}
            {message.text ? (
              <View style={[styles.caption, { bottom: insets.bottom + Spacing.xl }]}>
                <Text style={[styles.captionText, !media && styles.textOnly]}>{message.text}</Text>
              </View>
            ) : null}
            <View style={[styles.header, { top: insets.top + Spacing.sm }]}>
              <Pressable onPress={onClose} hitSlop={12} style={styles.close} accessibilityLabel={t('common.close')}>
                <Ionicons name="close" size={24} color={CameraColors.onStage} />
              </Pressable>
              <View style={styles.badge}>
                <Ionicons name="eye-outline" size={14} color={CameraColors.onStage} />
                <Text style={styles.badgeText}>{t('chat.view_once')}</Text>
              </View>
            </View>
          </>
        )}
        {/* Over everything while the app is not in front, so the switcher's
            snapshot and anything watching the screen get this instead. */}
        {away && !caught ? (
          <View style={StyleSheet.absoluteFill}>
            <Notice
              icon="lock-closed-outline"
              title={t('chat.view_once_protected_title')}
              body={t('chat.view_once_protected_body')}
            />
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

function Notice({
  icon,
  title,
  body,
  action,
  onAction,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.notice}>
      <View style={styles.noticeIcon}>
        <Ionicons name={icon} size={30} color={CameraColors.onStage} />
      </View>
      <Text style={styles.noticeTitle}>{title}</Text>
      <Text style={styles.noticeBody}>{body}</Text>
      {action && onAction ? (
        <Pressable onPress={onAction} style={styles.noticeButton} accessibilityRole="button">
          <Text style={styles.noticeButtonText}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Plays once, from a decrypted local copy: the endpoint needs auth and the bytes may be sealed. */
function OnceVideo({
  uri,
  mediaKey,
  mime,
}: {
  uri: string;
  mediaKey?: { key: string; nonce: string } | null;
  mime?: string;
}) {
  const id = mediaIdFromURL(uri);
  const cache = useCacheState(id ?? undefined);
  const isLocal = uri.startsWith('file:');
  const source = isLocal ? uri : cache.status === 'ready' ? cache.uri : null;

  useEffect(() => {
    if (id && !isLocal) void ensureLocal(id, { key: mediaKey, mime: mime ?? 'video/mp4' });
    // mediaKey is a fresh object every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isLocal, mime]);

  const player = useVideoPlayer(source, (p) => {
    p.loop = false;
  });
  useEffect(() => {
    if (source) player.play();
  }, [source, player]);

  if (!source) return <ActivityIndicator style={StyleSheet.absoluteFill} color={CameraColors.onStage} />;
  return (
    <VideoView
      player={player}
      style={StyleSheet.absoluteFill}
      contentFit="contain"
      nativeControls={false}
      allowsPictureInPicture={false}
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: CameraColors.stage },
  header: {
    position: 'absolute',
    left: Spacing.md,
    right: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  close: {
    width: 40,
    height: 40,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: CameraColors.control,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: CameraColors.control,
  },
  badgeText: { ...Typography.label, color: CameraColors.onStage },
  caption: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    alignItems: 'center',
  },
  captionText: { ...Typography.body, color: CameraColors.onStage, textAlign: 'center' },
  textOnly: { ...Typography.h2 },
  notice: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
    backgroundColor: CameraColors.stage,
  },
  noticeIcon: {
    width: 64,
    height: 64,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: CameraColors.control,
    marginBottom: Spacing.sm,
  },
  noticeTitle: { ...Typography.h3, color: CameraColors.onStage, textAlign: 'center' },
  noticeBody: { ...Typography.body, color: CameraColors.onStageMuted, textAlign: 'center' },
  noticeButton: {
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.pill,
    backgroundColor: CameraColors.controlActive,
  },
  noticeButtonText: { ...Typography.label, color: CameraColors.onStage },
});
