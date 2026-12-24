import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StoryTrim } from '@/components/camera/story-trim';
import { CustomWinkOverlay } from '@/components/chat/custom-wink-overlay';
import { StickerEditor } from '@/components/stickers/sticker-editor';
import { DRAG_AWAY } from '@/components/ui/keyboard-away';
import { PrimaryButton } from '@/components/ui/primary-button';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import {
  CUSTOM_WINK_MAX_BYTES,
  CUSTOM_WINK_MAX_MS,
  CUSTOM_WINK_NAME_MAX,
  WinkPrepareError,
  cleanWinkName,
  fitInBox,
  isVideoWink,
  videoNeedsCut,
  winkRejectKey,
} from '@/data/custom-wink';
import { readAnimated, winkFromPhoto, winkFromVideo } from '@/data/custom-wink-prepare';
import { saveWink, type PreparedWink } from '@/data/custom-wink-store';
import { appAlert } from '@/data/dialog-store';
import { formatBytes } from '@/data/media-cache';
import type { StickerEdit } from '@/data/sticker-edit';
import { showToast } from '@/data/toast-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

type Source = { uri: string; width?: number; height?: number; durationMs?: number; mime?: string; name?: string };

type Step =
  | { kind: 'choose' }
  | { kind: 'photo'; source: Source }
  | { kind: 'video'; source: Source }
  | { kind: 'preview'; wink: PreparedWink };

const looksAnimated = (s: Source) => {
  const mime = (s.mime ?? '').toLowerCase();
  const name = (s.name ?? s.uri).toLowerCase().split('?')[0];
  return mime === 'image/gif' || mime === 'image/webp' || name.endsWith('.gif') || name.endsWith('.webp');
};

const looksVideo = (s: Source) => (s.mime ?? '').startsWith('video/') || /\.(mp4|mov|m4v|3gp|webm)$/i.test(s.name ?? s.uri);

/**
 * Make a wink (#680) from a photo, a GIF or a video.
 *
 * Three steps, each optional past the first: pick something; frame the photo
 * or choose the stretch of the video; see it play the way the other person
 * will, give it a name if wanted, and keep it. It is kept on this phone, in
 * the winks tab of the sticker tray, and sent from there like the others.
 *
 * Reached from that tab: /winks/new
 */
export default function NewWinkScreen() {
  const { colors, isDark } = useTheme();
  const { width } = useWindowDimensions();
  const [step, setStep] = useState<Step>({ kind: 'choose' });
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [playKey, setPlayKey] = useState(0);
  const [playing, setPlaying] = useState(false);

  const fail = (err: unknown) => {
    const reason = err instanceof WinkPrepareError ? err.reason : 'unreadable';
    appAlert(t('winks.reject_title'), t(winkRejectKey(reason), {
      seconds: CUSTOM_WINK_MAX_MS / 1000,
      size: formatBytes(CUSTOM_WINK_MAX_BYTES),
    }));
  };

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  /** Route what was picked to the step it needs. */
  const take = (source: Source) =>
    run(async () => {
      if (looksVideo(source)) {
        const total = source.durationMs ?? 0;
        if (total <= 0 || videoNeedsCut(total)) {
          setStep({ kind: 'video', source });
          return;
        }
        const wink = await winkFromVideo(source.uri, { startMs: 0, endMs: total }, sizeOf(source));
        setStep({ kind: 'preview', wink });
        return;
      }
      if (looksAnimated(source)) {
        const read = await readAnimated(source.uri);
        if (read.kind === 'animated') {
          setStep({ kind: 'preview', wink: read.wink });
          return;
        }
      }
      setStep({ kind: 'photo', source });
    });

  const pickFromGallery = async (mediaTypes: ImagePicker.MediaType[]) => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes,
      allowsMultipleSelection: false,
      quality: 1,
      // The file as it is: a GIF stays a GIF instead of a still JPEG.
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current,
    });
    const asset = res.assets?.[0];
    if (res.canceled || !asset) return;
    void take({
      uri: asset.uri,
      width: asset.width,
      height: asset.height,
      durationMs: asset.duration ?? undefined,
      mime: asset.mimeType ?? (asset.type === 'video' ? 'video/mp4' : undefined),
      name: asset.fileName ?? undefined,
    });
  };

  const pickFile = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      multiple: false,
      copyToCacheDirectory: true,
      type: ['image/gif', 'image/webp', 'image/*', 'video/*'],
    });
    const asset = res.assets?.[0];
    if (res.canceled || !asset) return;
    if (looksVideo({ uri: asset.uri, mime: asset.mimeType, name: asset.name })) {
      // A file from Files has no length attached; the trimmer reads it from the player.
      setStep({ kind: 'video', source: { uri: asset.uri, mime: asset.mimeType, name: asset.name } });
      return;
    }
    void take({ uri: asset.uri, mime: asset.mimeType, name: asset.name });
  };

  const keep = (wink: PreparedWink) =>
    run(async () => {
      saveWink(wink, cleanWinkName(name) || undefined);
      showToast(t('winks.saved'));
      router.back();
    });

  const endPreview = useCallback(() => setPlaying(false), []);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <ScreenBackdrop />
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <View style={styles.topBar}>
        <Pressable
          onPress={() => (step.kind === 'choose' ? router.back() : setStep({ kind: 'choose' }))}
          hitSlop={10}
          style={[styles.iconBtn, { backgroundColor: colors.surfaceMuted }]}
          accessibilityRole="button"
          accessibilityLabel={step.kind === 'choose' ? t('common.close') : t('common.back')}
        >
          <Ionicons name={step.kind === 'choose' ? 'close' : 'chevron-back'} size={22} color={colors.text} />
        </Pressable>
        <Text style={[styles.topTitle, { color: colors.text }]}>{t('winks.create_title')}</Text>
        <View style={styles.iconBtn} />
      </View>

      {step.kind === 'choose' ? (
        <ScrollView keyboardDismissMode={DRAG_AWAY} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
          <Text style={[styles.intro, { color: colors.textSecondary }]}>
            {t('winks.create_intro', { seconds: CUSTOM_WINK_MAX_MS / 1000, size: formatBytes(CUSTOM_WINK_MAX_BYTES) })}
          </Text>
          <SourceRow icon="image-outline" title={t('winks.from_photo')} hint={t('winks.from_photo_hint')} disabled={busy} onPress={() => void pickFromGallery(['images'])} />
          <SourceRow icon="videocam-outline" title={t('winks.from_video')} hint={t('winks.from_video_hint', { seconds: CUSTOM_WINK_MAX_MS / 1000 })} disabled={busy} onPress={() => void pickFromGallery(['videos'])} />
          <SourceRow icon="document-outline" title={t('winks.from_file')} hint={t('winks.from_file_hint')} disabled={busy} onPress={() => void pickFile()} />
          {busy ? <ActivityIndicator style={styles.busy} color={colors.primary} /> : null}
        </ScrollView>
      ) : null}

      {step.kind === 'preview' ? (
        <ScrollView keyboardDismissMode={DRAG_AWAY} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={[styles.stage, { backgroundColor: colors.surfaceMuted, height: Math.min(width - Spacing.lg * 2, 360) }]}>
            <WinkPreview wink={step.wink} box={Math.min(width - Spacing.lg * 4, 300)} />
          </View>
          <Text style={[styles.meta, { color: colors.textMuted }]}>
            {[
              step.wink.ms > 0 ? t('winks.seconds', { seconds: (step.wink.ms / 1000).toFixed(1) }) : t('winks.still'),
              formatBytes(step.wink.bytes),
            ].join(' · ')}
          </Text>
          <View style={[styles.nameBox, { borderColor: colors.border }]}>
            <TextInput
              value={name}
              onChangeText={(v) => setName(v.slice(0, CUSTOM_WINK_NAME_MAX))}
              placeholder={t('winks.name_placeholder')}
              placeholderTextColor={colors.textMuted}
              style={[styles.nameInput, { color: colors.text }]}
              maxLength={CUSTOM_WINK_NAME_MAX}
              returnKeyType="done"
            />
          </View>
          <PrimaryButton
            label={t('winks.play_preview')}
            variant="secondary"
            onPress={() => {
              setPlayKey((k) => k + 1);
              setPlaying(true);
            }}
          />
          <PrimaryButton label={t('winks.keep')} loading={busy} onPress={() => void keep(step.wink)} />
          <Text style={[styles.note, { color: colors.textMuted }]}>{t('winks.kept_here')}</Text>
        </ScrollView>
      ) : null}

      {step.kind === 'photo' ? (
        <StickerEditor
          uri={step.source.uri}
          size={sizeOf(step.source)}
          onCancel={() => setStep({ kind: 'choose' })}
          onSave={(edit: StickerEdit) => {
            const source = step.source;
            void run(async () => {
              const wink = await winkFromPhoto(source.uri, sizeOf(source), edit);
              setStep({ kind: 'preview', wink });
            });
          }}
        />
      ) : null}

      {step.kind === 'video' ? (
        <VideoCut
          source={step.source}
          busy={busy}
          onCancel={() => setStep({ kind: 'choose' })}
          onCut={(range, size) => {
            const source = step.source;
            void run(async () => {
              const wink = await winkFromVideo(source.uri, range, size ?? sizeOf(source));
              setStep({ kind: 'preview', wink });
            });
          }}
        />
      ) : null}

      {step.kind === 'preview' && playing ? (
        <CustomWinkOverlay
          wink={{ uri: step.wink.uri, mime: step.wink.mime, w: step.wink.w, h: step.wink.h, ms: step.wink.ms }}
          playKey={playKey}
          soundOn={false}
          onDone={endPreview}
        />
      ) : null}
    </SafeAreaView>
  );
}

function sizeOf(s: Source): { width: number; height: number } | undefined {
  return s.width && s.height ? { width: s.width, height: s.height } : undefined;
}

function SourceRow({
  icon,
  title,
  hint,
  disabled,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  hint: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const { colors, card } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={hint}
      style={({ pressed }) => [styles.row, { backgroundColor: card }, pressed && { opacity: 0.7 }, disabled && { opacity: 0.5 }]}
    >
      <View style={[styles.rowIcon, { backgroundColor: colors.surfaceMuted }]}>
        <Ionicons name={icon} size={22} color={colors.primary} />
      </View>
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.rowHint, { color: colors.textSecondary }]}>{hint}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

/** The wink on a loop, still or moving, as it will look. */
function WinkPreview({ wink, box }: { wink: PreparedWink; box: number }) {
  const size = fitInBox(wink.w, wink.h, box);
  const video = isVideoWink(wink.mime);
  const player = useVideoPlayer(video ? wink.uri : null, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });
  return (
    <View style={[size, styles.previewFrame]}>
      {video ? (
        <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls={false} />
      ) : (
        <Image source={{ uri: wink.uri }} style={StyleSheet.absoluteFill} contentFit="contain" />
      )}
    </View>
  );
}

/** The video behind the trimmer, so the chosen stretch can be watched. */
function VideoCut({
  source,
  busy,
  onCancel,
  onCut,
}: {
  source: Source;
  busy: boolean;
  onCancel: () => void;
  onCut: (range: { startMs: number; endMs: number }, size?: { width: number; height: number }) => void;
}) {
  const [durationMs, setDurationMs] = useState(source.durationMs ?? 0);
  const [size, setSize] = useState<{ width: number; height: number } | undefined>(sizeOf(source));
  const player = useVideoPlayer(source.uri, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });
  // A file picked from Files comes with no length: the player knows it once loaded.
  useEffect(() => {
    const sub = player.addListener('sourceLoad', (e) => {
      if (e.duration > 0) setDurationMs((d) => d || Math.round(e.duration * 1000));
      const track = e.availableVideoTracks?.[0]?.size;
      if (track?.width && track?.height) setSize((s) => s ?? { width: track.width, height: track.height });
    });
    return () => sub.remove();
  }, [player]);
  return (
    <View style={StyleSheet.absoluteFill}>
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls={false} />
      {durationMs > 0 ? (
        <StoryTrim
          durationMs={durationMs}
          maxMs={CUSTOM_WINK_MAX_MS}
          busy={busy}
          title={t('winks.cut_title')}
          hint={t('winks.cut_hint', { seconds: CUSTOM_WINK_MAX_MS / 1000 })}
          onCancel={onCancel}
          onApply={(range) => onCut(range, size)}
        />
      ) : (
        <ActivityIndicator style={StyleSheet.absoluteFill} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    height: 56,
  },
  iconBtn: {
    width: Sizes.iconButton,
    height: Sizes.iconButton,
    borderRadius: Sizes.iconButton / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: { ...Typography.h3 },
  body: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xl, gap: Spacing.md },
  intro: { ...Typography.callout, paddingVertical: Spacing.sm },
  busy: { marginTop: Spacing.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radii.lg,
  },
  rowIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { ...Typography.bodyStrong },
  rowHint: { ...Typography.caption },
  stage: { borderRadius: Radii.lg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  previewFrame: { borderRadius: Radii.md, overflow: 'hidden' },
  meta: { ...Typography.caption, textAlign: 'center' },
  nameBox: { borderWidth: 1, borderRadius: Radii.lg, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  nameInput: { ...Typography.body, padding: 0 },
  note: { ...Typography.caption, textAlign: 'center' },
});
