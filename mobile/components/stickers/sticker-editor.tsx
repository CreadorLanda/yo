import { Ionicons } from '@expo/vector-icons';
import { Canvas, Image as SkiaImage, type SkImage } from '@shopify/react-native-skia';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Pattern, Rect } from 'react-native-svg';

import { DRAG_AWAY, Modal } from '@/components/ui/keyboard-away';
import { Text, TextInput } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import {
  DEFAULT_EDIT,
  MAX_TEXT_LENGTH,
  OUTLINE_COLORS,
  OUTLINE_WIDTHS,
  TEXT_COLORS,
  panBy,
  rotateBy,
  setOutline,
  setText,
  setZoom,
  type StickerEdit,
} from '@/data/sticker-edit';
import { loadStickerSource } from '@/data/sticker-from-image';
import { renderSticker } from '@/data/sticker-render';
import { t } from '@/i18n';

type Tool = 'turn' | 'outline' | 'text';
const TEXT_SPOTS = [0.18, 0.5, 0.82] as const;

/**
 * The step between picking a picture and keeping it as a sticker. It opens
 * with the automatic fit already applied, so saving straight away is one tap;
 * everything here is optional. The preview is drawn by the same function as the
 * saved file (renderSticker), at the size it will have.
 */
export function StickerEditor({
  uri,
  size,
  onCancel,
  onSave,
}: {
  uri: string;
  size?: { width: number; height: number };
  onCancel: () => void;
  onSave: (edit: StickerEdit) => void;
}) {
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const side = Math.min(win.width - Spacing.lg * 2, 380);

  const [source, setSource] = useState<SkImage | null>(null);
  const [failed, setFailed] = useState(false);
  const [edit, setEdit] = useState<StickerEdit>(DEFAULT_EDIT);
  const [tool, setTool] = useState<Tool>('turn');
  const [draft, setDraft] = useState('');

  useEffect(() => {
    let image: SkImage | null = null;
    let cancelled = false;
    loadStickerSource(uri, size)
      .then((img) => {
        if (cancelled) img.dispose();
        else {
          image = img;
          setSource(img);
        }
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      image?.dispose();
    };
  }, [uri, size]);

  // A drag fires dozens of changes a second; each one would redraw the sticker
  // and re-run the Skia filters. The deferred value lets React skip the frames
  // it has no time for, so the finger stays ahead of the picture and the last
  // position is always the one drawn.
  const shown = useDeferredValue(edit);
  const preview = useMemo(() => (source ? renderSticker(source, shown) : null), [source, shown]);
  // Dropped a moment after it is replaced, not at once: the canvas may still be
  // painting the old frame, and a disposed image under it can crash.
  useEffect(() => {
    return () => {
      const old = preview;
      if (old) setTimeout(() => old.dispose(), 400);
    };
  }, [preview]);

  const w = source?.width() ?? 1;
  const h = source?.height() ?? 1;

  const pan = Gesture.Pan()
    .runOnJS(true)
    .onChange((e) => setEdit((cur) => panBy(cur, e.changeX / side, e.changeY / side, w, h)));
  const pinch = Gesture.Pinch()
    .runOnJS(true)
    .onChange((e) => setEdit((cur) => setZoom(cur, cur.zoom * e.scaleChange, w, h)));
  const gesture = Gesture.Simultaneous(pan, pinch);

  const setLine = (value: string) => {
    setDraft(value);
    setEdit((cur) => setText(cur, { value, color: cur.text?.color ?? '#FFFFFF', y: cur.text?.y ?? 0.82 }));
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onCancel} statusBarTranslucent>
      <GestureHandlerRootView style={[styles.root, { paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, Spacing.md) }]}>
        <View style={styles.header}>
          <Pressable onPress={onCancel} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('common.cancel')}>
            <Ionicons name="close" size={26} color={CameraColors.onStage} />
          </Pressable>
          <Text style={styles.title}>{t('stickers.editor_title')}</Text>
          <Pressable
            onPress={() => onSave(edit)}
            disabled={!source}
            style={[styles.save, !source && { opacity: 0.4 }]}
            accessibilityRole="button"
            accessibilityLabel={t('stickers.editor_save')}>
            <Text style={styles.saveLabel}>{t('stickers.editor_save')}</Text>
          </Pressable>
        </View>

        <View style={styles.stage}>
          <GestureDetector gesture={gesture}>
            <View style={{ width: side, height: side, borderRadius: Radii.lg, overflow: 'hidden' }}>
              <Svg width={side} height={side} style={StyleSheet.absoluteFill}>
                <Defs>
                  <Pattern id="checker" width="24" height="24" patternUnits="userSpaceOnUse">
                    <Rect width="24" height="24" fill={CameraColors.surface} />
                    <Rect width="12" height="12" fill={CameraColors.hairline} />
                    <Rect x="12" y="12" width="12" height="12" fill={CameraColors.hairline} />
                  </Pattern>
                </Defs>
                <Rect width={side} height={side} fill="url(#checker)" />
              </Svg>
              {preview ? (
                <Canvas style={{ width: side, height: side }}>
                  <SkiaImage image={preview} x={0} y={0} width={side} height={side} fit="fill" />
                </Canvas>
              ) : failed ? (
                <View style={styles.center}>
                  <Text style={styles.hint}>{t('stickers.create_failed_unreadable')}</Text>
                </View>
              ) : (
                <View style={styles.center}>
                  <ActivityIndicator color={CameraColors.onStage} />
                </View>
              )}
            </View>
          </GestureDetector>
          <Text style={styles.hint}>{t('stickers.editor_hint')}</Text>
        </View>

        <View style={styles.tabs}>
          {(['turn', 'outline', 'text'] as const).map((id) => (
            <Pressable
              key={id}
              onPress={() => setTool(id)}
              style={[styles.tab, tool === id && styles.tabActive]}
              accessibilityRole="tab"
              accessibilityState={{ selected: tool === id }}>
              <Ionicons
                name={id === 'turn' ? 'refresh' : id === 'outline' ? 'ellipse-outline' : 'text'}
                size={18}
                color={CameraColors.onStage}
              />
              <Text style={styles.tabLabel}>{t(`stickers.editor_${id}`)}</Text>
            </Pressable>
          ))}
        </View>

        <ScrollView keyboardDismissMode={DRAG_AWAY} contentContainerStyle={styles.tools} keyboardShouldPersistTaps="handled">
          {tool === 'turn' ? (
            <View style={styles.row}>
              <Pressable style={styles.chip} onPress={() => setEdit((c) => rotateBy(c, -1))} accessibilityRole="button" accessibilityLabel={t('stickers.editor_turn_left')}>
                <Ionicons name="arrow-undo" size={20} color={CameraColors.onStage} />
              </Pressable>
              <Pressable style={styles.chip} onPress={() => setEdit((c) => rotateBy(c, 1))} accessibilityRole="button" accessibilityLabel={t('stickers.editor_turn_right')}>
                <Ionicons name="arrow-redo" size={20} color={CameraColors.onStage} />
              </Pressable>
              <Pressable style={styles.chip} onPress={() => setEdit((c) => setZoom({ ...c, panX: 0, panY: 0 }, 1, w, h))} accessibilityRole="button" accessibilityLabel={t('stickers.editor_reset_crop')}>
                <Ionicons name="scan-outline" size={20} color={CameraColors.onStage} />
              </Pressable>
            </View>
          ) : null}

          {tool === 'outline' ? (
            <>
              <View style={styles.row}>
                <Pressable style={[styles.chip, !edit.outline && styles.chipActive]} onPress={() => setEdit((c) => setOutline(c, null, w, h))} accessibilityRole="radio" accessibilityState={{ selected: !edit.outline }}>
                  <Text style={styles.chipLabel}>{t('stickers.editor_none')}</Text>
                </Pressable>
                {OUTLINE_COLORS.map((color) => (
                  <Pressable
                    key={color}
                    onPress={() => setEdit((c) => setOutline(c, { color, width: c.outline?.width ?? OUTLINE_WIDTHS[1] }, w, h))}
                    style={[styles.dot, { backgroundColor: color }, edit.outline?.color === color && styles.dotActive]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: edit.outline?.color === color }}
                    accessibilityLabel={t('stickers.editor_outline_color')}
                  />
                ))}
              </View>
              {edit.outline ? (
                <View style={styles.row}>
                  {OUTLINE_WIDTHS.map((width) => (
                    <Pressable
                      key={width}
                      onPress={() => setEdit((c) => setOutline(c, { color: c.outline?.color ?? '#FFFFFF', width }, w, h))}
                      style={[styles.chip, edit.outline?.width === width && styles.chipActive]}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: edit.outline?.width === width }}
                      accessibilityLabel={t('stickers.editor_outline_width')}>
                      <View style={{ width: 8 + width, height: 8 + width, borderRadius: 20, backgroundColor: CameraColors.onStage }} />
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </>
          ) : null}

          {tool === 'text' ? (
            <>
              <TextInput
                value={draft}
                onChangeText={setLine}
                placeholder={t('stickers.editor_text_placeholder')}
                placeholderTextColor={CameraColors.onStageFaint}
                maxLength={MAX_TEXT_LENGTH}
                style={styles.input}
              />
              <View style={styles.row}>
                {TEXT_COLORS.map((color) => (
                  <Pressable
                    key={color}
                    onPress={() => setEdit((c) => (c.text ? setText(c, { ...c.text, color }) : c))}
                    style={[styles.dot, { backgroundColor: color }, edit.text?.color === color && styles.dotActive]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: edit.text?.color === color }}
                    accessibilityLabel={t('stickers.editor_text_color')}
                  />
                ))}
              </View>
              <View style={styles.row}>
                {TEXT_SPOTS.map((y, i) => (
                  <Pressable
                    key={y}
                    onPress={() => setEdit((c) => (c.text ? setText(c, { ...c.text, y }) : c))}
                    style={[styles.chip, edit.text?.y === y && styles.chipActive]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: edit.text?.y === y }}>
                    <Text style={styles.chipLabel}>{t(`stickers.editor_spot_${i}`)}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}
        </ScrollView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: CameraColors.stage },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  title: { ...Typography.bodyStrong, color: CameraColors.onStage },
  save: { backgroundColor: CameraColors.controlActive, borderRadius: Radii.pill, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm },
  saveLabel: { ...Typography.bodyStrong, color: CameraColors.onStage },
  stage: { alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.md },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.lg },
  hint: { ...Typography.caption, color: CameraColors.onStageMuted, textAlign: 'center' },
  tabs: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.lg },
  tab: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, borderRadius: Radii.pill, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, backgroundColor: CameraColors.control },
  tabActive: { backgroundColor: CameraColors.controlActive },
  tabLabel: { ...Typography.caption, color: CameraColors.onStage },
  tools: { gap: Spacing.md, padding: Spacing.lg },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm },
  chip: { minWidth: 44, height: 40, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.md, borderRadius: Radii.pill, backgroundColor: CameraColors.control, borderWidth: 2, borderColor: 'transparent' },
  chipActive: { borderColor: CameraColors.onStage },
  chipLabel: { ...Typography.caption, color: CameraColors.onStage },
  dot: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: CameraColors.onStageFaint },
  dotActive: { borderColor: CameraColors.onStage, borderWidth: 3 },
  input: { ...Typography.body, color: CameraColors.onStage, backgroundColor: CameraColors.control, borderRadius: Radii.md, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
});
