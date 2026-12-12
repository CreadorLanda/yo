import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import * as Clipboard from 'expo-clipboard';
import * as Sharing from 'expo-sharing';
import { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Modal, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ViewShot, { captureRef } from 'react-native-view-shot';

import { SheetGlass } from '@/components/ui/sheet-glass';
import { Text } from '@/components/ui/text';
import { CallColors, Radii, Spacing, Typography } from '@/constants/theme';
import { appAlert } from '@/data/dialog-store';
import { showToast } from '@/data/toast-store';
import { profileShareUrl, shareSpec, SHARE_TARGETS, type ShareTarget } from '@/data/profile-share';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

type ProfileShareSheetProps = {
  visible: boolean;
  name: string;
  username: string;
  bio: string;
  link: string;
  /** Public profile URL (/u/<username>); falls back to the handle when empty. */
  shareUrl?: string | null;
  photoUri?: string;
  /** The text sent with the link. Defaults to "find me", for your own profile. */
  message?: string;
  /** Heading. Defaults to "Your profile card". */
  title?: string;
  onClose: () => void;
};

const TARGET_ICONS: Record<Exclude<ShareTarget, 'more'>, keyof typeof Ionicons.glyphMap> = {
  whatsapp: 'logo-whatsapp',
  messenger: 'chatbubble-ellipses-outline',
  facebook: 'logo-facebook',
  image: 'image-outline',
  copy: 'link-outline',
};

export function ProfileShareSheet({
  visible,
  name,
  username,
  bio,
  link,
  shareUrl,
  photoUri,
  message: messageOverride,
  title,
  onClose,
}: ProfileShareSheetProps) {
  const { colors } = useTheme();
  // The modal draws under the system navigation bar; keep the button above it.
  const insets = useSafeAreaInsets();
  const cardRef = useRef<View>(null);
  const [sharing, setSharing] = useState(false);
  const url = shareUrl ?? profileShareUrl(username) ?? link;
  const message = messageOverride ?? t('profile.share_message', { link: url });

  const capture = async (size: { width: number; height: number } | null) =>
    captureRef(cardRef, { format: 'png', quality: 1, result: 'tmpfile', ...(size ?? {}) });

  const shareImage = async (size: { width: number; height: number } | null) => {
    const uri = await capture(size);
    if (!(await Sharing.isAvailableAsync())) throw new Error('share_unavailable');
    await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png' });
  };

  const share = async (target: ShareTarget = 'more') => {
    if (sharing) return;
    setSharing(true);
    const spec = shareSpec(target, url, message);
    try {
      if (spec.mode === 'copy') {
        await Clipboard.setStringAsync(url);
        appAlert(t('profile.share_copied_title'), t('profile.share_copied_body'));
        return;
      }
      if (spec.mode === 'link' && spec.openUrl) {
        try {
          await Linking.openURL(spec.openUrl);
          onClose();
          return;
        } catch {
          // App not installed: fall through to the system sheet below.
        }
      }
      if (spec.mode === 'image') {
        // The card goes out as an image through the system sheet; the link is
        // on the clipboard to paste into the caption.
        await Clipboard.setStringAsync(url);
        // Said out loud: otherwise the link is on the clipboard and nobody knows to paste it.
        showToast(t('profile.share_link_on_clipboard'));
      }
      await shareImage(spec.image);
      onClose();
    } catch {
      try {
        await Share.share({ message });
        onClose();
      } catch {
        appAlert(t('profile.share_failed_title'), t('profile.share_failed_body'));
      }
    } finally {
      setSharing(false);
    }
  };

  const initials = name.trim().slice(0, 1).toLocaleUpperCase() || '?';

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.scrim, { backgroundColor: CallColors.scrim }]}>
        <View style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.xl }]}>
          <SheetGlass color={colors.surfaceElevated} />
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.text }]}>{title ?? t('profile.share_card_title')}</Text>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={t('profile.cancel')}
              style={styles.closeButton}
            >
              <Ionicons name="close" size={22} color={colors.text} />
            </Pressable>
          </View>

          <View style={styles.preview}>
            <ViewShot ref={cardRef as never} style={[styles.card, { backgroundColor: colors.surface }]}>
              <View style={[styles.brandMark, { backgroundColor: colors.primary }]}>
                <Text style={[styles.brandInitial, { color: colors.onPrimary }]}>Z</Text>
              </View>
              <Text style={[styles.brand, { color: colors.textSecondary }]}>ZwoSocial</Text>

              <View style={[styles.avatar, { backgroundColor: colors.surfaceMuted }]}>
                {photoUri ? (
                  <Image source={{ uri: photoUri }} style={styles.avatarImage} contentFit="cover" />
                ) : (
                  <Text style={[styles.initials, { color: colors.primary }]}>{initials}</Text>
                )}
              </View>

              <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>{name}</Text>
              <Text style={[styles.username, { color: colors.primary }]} numberOfLines={1}>@{username}</Text>
              {bio.trim() ? (
                <Text style={[styles.bio, { color: colors.textSecondary }]} numberOfLines={3}>
                  {bio.trim()}
                </Text>
              ) : null}

              <View style={[styles.linkPill, { backgroundColor: colors.surfaceMuted }]}>
                <Ionicons name="person-outline" size={15} color={colors.primary} />
                <Text style={[styles.link, { color: colors.text }]} numberOfLines={1}>{url}</Text>
              </View>
            </ViewShot>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.targets}>
            {SHARE_TARGETS.filter((target) => target !== 'more').map((target) => (
              <Pressable
                key={target}
                onPress={() => share(target)}
                disabled={sharing}
                accessibilityRole="button"
                accessibilityLabel={t(`profile.share_target_${target}`)}
                style={[styles.target, { backgroundColor: colors.surfaceMuted }, sharing && styles.disabled]}
              >
                <Ionicons name={TARGET_ICONS[target]} size={22} color={colors.primary} />
                <Text style={[styles.targetLabel, { color: colors.text }]} numberOfLines={1}>
                  {t(`profile.share_target_${target}`)}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <Pressable
            onPress={() => share('more')}
            disabled={sharing}
            accessibilityRole="button"
            style={[styles.shareButton, { backgroundColor: colors.primary }, sharing && styles.disabled]}
          >
            {sharing ? <ActivityIndicator color={colors.onPrimary} /> : <Ionicons name="share-outline" size={20} color={colors.onPrimary} />}
            <Text style={[styles.shareLabel, { color: colors.onPrimary }]}>
              {sharing ? t('profile.share_card_preparing') : t('profile.share_card_action')}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xl,
    gap: Spacing.md,
    overflow: 'hidden',
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { ...Typography.h3 },
  closeButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  preview: { alignItems: 'center', paddingVertical: Spacing.xs, width: '100%' },
  card: {
    width: 320,
    maxWidth: '100%',
    minHeight: 390,
    borderRadius: Radii.xl,
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.lg,
    overflow: 'hidden',
  },
  brandMark: { width: 30, height: 30, borderRadius: Radii.md, alignItems: 'center', justifyContent: 'center' },
  brandInitial: { ...Typography.bodyStrong },
  brand: { ...Typography.caption, marginTop: Spacing.xs },
  avatar: { width: 88, height: 88, borderRadius: Radii.pill, marginTop: Spacing.md, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarImage: { width: '100%', height: '100%' },
  initials: { ...Typography.h1 },
  name: { ...Typography.h2, textAlign: 'center', marginTop: Spacing.md },
  username: { ...Typography.callout, textAlign: 'center', marginTop: Spacing.xs },
  bio: { ...Typography.body, textAlign: 'center', marginTop: Spacing.md, lineHeight: 22 },
  linkPill: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, borderRadius: Radii.pill, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, marginTop: 'auto' },
  link: { ...Typography.caption },
  targets: { gap: Spacing.sm, paddingVertical: Spacing.xs },
  target: { width: 84, minHeight: 68, borderRadius: Radii.lg, alignItems: 'center', justifyContent: 'center', gap: Spacing.xs, paddingHorizontal: Spacing.xs },
  targetLabel: { ...Typography.caption },
  shareButton: { minHeight: 52, borderRadius: Radii.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm },
  shareLabel: { ...Typography.bodyStrong },
  disabled: { opacity: 0.7 },
});
