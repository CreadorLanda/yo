import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CropOverlay, type CropRect } from '@/components/chat/editor-crop';
import { RoundBtn } from '@/components/camera/camera-ui';
import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import { t } from '@/i18n';

/** Ratios a story photo is usually cut to; 9:16 fills the screen. */
const STORY_ASPECTS: { key: string; label: string; ratio: number | null }[] = [
  { key: 'free', label: '', ratio: null },
  { key: '9:16', label: '9:16', ratio: 9 / 16 },
  { key: '1:1', label: '1:1', ratio: 1 },
  { key: '4:5', label: '4:5', ratio: 4 / 5 },
];

type Working = { uri: string; w: number; h: number };

/**
 * Crop and rotate a story photo, over the editor.
 *
 * It opens on the photo as it is now, so cropping twice cuts further; Reset
 * goes back to the photo as captured.
 *
 * The photo is decoded once on the way in, so the pixels here are the ones
 * the crop cuts (a camera file's EXIF turn is already applied). Rotating is
 * done to the file straight away and clears the frame; the crop is cut on
 * Done. What comes back is a new JPEG; the filter is still baked on publish.
 */
export function StoryCrop({
  uri,
  original,
  onCancel,
  onDone,
}: {
  /** The photo as it is in the editor now. */
  uri: string;
  /** The photo as captured, for Reset. */
  original: string;
  onCancel: () => void;
  /** The new file, or null when nothing was changed. */
  onDone: (uri: string | null) => void;
}) {
  const insets = useSafeAreaInsets();
  const [working, setWorking] = useState<Working | null>(null);
  /** The working file is no longer the one this opened on. */
  const [changed, setChanged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [aspect, setAspect] = useState<number | null>(null);
  const [crop, setCrop] = useState<CropRect | null>(null);
  const [area, setArea] = useState<{ w: number; h: number } | null>(null);
  // Remounts the frame: a rotate or a reset starts it over.
  const [frameKey, setFrameKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const ref = await ImageManipulator.manipulate(uri).renderAsync();
        if (!cancelled) setWorking({ uri, w: ref.width, h: ref.height });
      } catch {
        if (!cancelled) onCancel();
      }
    })();
    return () => {
      cancelled = true;
    };
    // The photo does not change while this is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uri]);

  // The picture drawn whole inside the free area, and the frame laid over
  // exactly that, so the frame's pixels scale straight to the file's.
  const drawn =
    working && area
      ? (() => {
          const scale = Math.min(area.w / working.w, area.h / working.h);
          return { w: working.w * scale, h: working.h * scale, scale };
        })()
      : null;

  const restartFrame = () => {
    setCrop(null);
    setFrameKey((k) => k + 1);
  };

  const rotate = async () => {
    if (!working || busy) return;
    setBusy(true);
    try {
      const ref = await ImageManipulator.manipulate(working.uri).rotate(-90).renderAsync();
      const saved = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 0.95 });
      setWorking({ uri: saved.uri, w: saved.width, h: saved.height });
      setChanged(true);
      restartFrame();
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    if (!working || busy) return;
    setAspect(null);
    if (working.uri !== original) {
      setBusy(true);
      try {
        const ref = await ImageManipulator.manipulate(original).renderAsync();
        setWorking({ uri: original, w: ref.width, h: ref.height });
        setChanged(uri !== original);
      } finally {
        setBusy(false);
      }
    }
    restartFrame();
  };

  const done = async () => {
    if (!working || !drawn || busy) return;
    if (!crop && !changed) {
      onDone(null);
      return;
    }
    if (!crop) {
      // Rotated or reset, nothing cut: the working file is the answer.
      onDone(working.uri);
      return;
    }
    setBusy(true);
    try {
      const ctx = ImageManipulator.manipulate(working.uri);
      const originX = Math.max(0, Math.round(crop.x / drawn.scale));
      const originY = Math.max(0, Math.round(crop.y / drawn.scale));
      const width = Math.min(working.w - originX, Math.round(crop.width / drawn.scale));
      const height = Math.min(working.h - originY, Math.round(crop.height / drawn.scale));
      if (width > 1 && height > 1) ctx.crop({ originX, originY, width, height });
      const ref = await ctx.renderAsync();
      const saved = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 0.92 });
      onDone(saved.uri);
    } catch {
      setBusy(false);
    }
  };

  return (
    <Animated.View entering={FadeIn.duration(160)} style={styles.root}>
      <View style={[styles.topBar, { paddingTop: insets.top + Spacing.sm }]}>
        <RoundBtn onPress={onCancel} icon="close" />
        <Text style={styles.title}>{t('stories.crop')}</Text>
        <Pressable
          onPress={done}
          disabled={!drawn || busy}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('stories.crop_done')}
          style={({ pressed }) => [styles.doneBtn, pressed && { opacity: 0.8 }]}
        >
          <Ionicons name="checkmark" size={22} color={CameraColors.stage} />
        </Pressable>
      </View>

      <View
        style={styles.area}
        onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      >
        {working && drawn ? (
          <View style={{ width: drawn.w, height: drawn.h }}>
            <Image source={{ uri: working.uri }} style={StyleSheet.absoluteFill} contentFit="fill" />
            <CropOverlay
              key={frameKey}
              canvasW={drawn.w}
              canvasH={drawn.h}
              aspect={aspect}
              onChange={setCrop}
              aspectBar={false}
            />
          </View>
        ) : (
          <ActivityIndicator color={CameraColors.onStage} />
        )}
        {busy && working ? (
          <View style={styles.busy}>
            <ActivityIndicator color={CameraColors.onStage} />
          </View>
        ) : null}
      </View>

      <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, Spacing.lg) }]}>
        <View style={styles.row}>
          {STORY_ASPECTS.map((a) => {
            const active = a.ratio === aspect;
            return (
              <Pressable
                key={a.key}
                onPress={() => {
                  setAspect(a.ratio);
                  if (a.ratio == null) restartFrame();
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                accessibilityLabel={a.ratio == null ? t('stories.crop_free') : a.label}
                style={[styles.chip, active && styles.chipActive]}
              >
                {a.ratio == null ? (
                  <Ionicons name="resize-outline" size={16} color={CameraColors.onStage} />
                ) : (
                  <Text style={styles.chipText}>{a.label}</Text>
                )}
              </Pressable>
            );
          })}
        </View>
        <View style={styles.row}>
          <Pressable
            onPress={rotate}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={t('stories.crop_rotate')}
            style={styles.tool}
          >
            <Ionicons name="refresh-outline" size={20} color={CameraColors.onStage} style={styles.rotateIcon} />
            <Text style={styles.toolText}>{t('stories.crop_rotate')}</Text>
          </Pressable>
          <Pressable
            onPress={reset}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={t('stories.crop_reset')}
            style={styles.tool}
          >
            <Ionicons name="arrow-undo-outline" size={20} color={CameraColors.onStage} />
            <Text style={styles.toolText}>{t('stories.crop_reset')}</Text>
          </Pressable>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, backgroundColor: CameraColors.stage },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  title: { ...Typography.bodyStrong, color: CameraColors.onStage },
  doneBtn: {
    width: 40,
    height: 40,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: CameraColors.onStage,
  },
  area: {
    flex: 1,
    margin: Spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  busy: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: CameraColors.scrim,
  },
  bottom: { gap: Spacing.md, paddingHorizontal: Spacing.lg },
  row: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.sm },
  chip: {
    minWidth: 52,
    height: 34,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: CameraColors.control,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: CameraColors.hairline,
  },
  chipActive: { backgroundColor: CameraColors.controlActive },
  chipText: { ...Typography.caption, color: CameraColors.onStage, fontWeight: '600' },
  tool: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    height: 36,
    borderRadius: Radii.pill,
    backgroundColor: CameraColors.control,
  },
  rotateIcon: { transform: [{ scaleX: -1 }] },
  toolText: { ...Typography.caption, color: CameraColors.onStage },
});
