import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeOut, Layout } from 'react-native-reanimated';

import { DRAG_AWAY } from '@/components/ui/keyboard-away';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { CachedImage } from '@/components/ui/cached-image';
import { appAlert } from '@/data/dialog-store';
import { uploadMedia } from '@/data/api/media';
import { MAX_STATIC_BYTES, MIN_STICKERS, type StickerPackDTO } from '@/data/api/stickers';
import { stickerMimeType, validateSticker } from '@/data/sticker-format';
import { takeIncomingStickerFiles } from '@/data/incoming-sticker-files';
import { rejectKey, rejectSummary } from '@/data/sticker-intake';
import { readFileBytes, writeTempFile, deleteTempFile } from '@/data/file-bytes';
import {
  commitImport,
  previewFromBundle,
  previewFromFiles,
  mergePreviews,
  settlePreview,
  type ImportPreview,
} from '@/data/sticker-import';
import {
  folderImportSupported,
  requestFolder,
  savedFolder,
  scanFolder,
  splitIntoPacks,
} from '@/data/sticker-folder';
import { StickerEditor } from '@/components/stickers/sticker-editor';
import type { StickerEdit } from '@/data/sticker-edit';
import { StickerPrepareError } from '@/data/sticker-from-image';
import { discardPendingSticker, pendingStickers, retryStickerOutbox, useStickerOutboxSummary } from '@/data/sticker-outbox';
import { showToast } from '@/data/toast-store';
import { addCustomEmoji, bootstrapStickers, createStickerFromImage, importPack, refreshStickerPacks, removeCustomEmoji, removePack, useStickerPacks } from '@/data/sticker-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';

export default function StickersScreen() {
  const { colors, isDark, card } = useTheme();
  const { packs, loaded } = useStickerPacks();
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [customPreview, setCustomPreview] = useState<{ name: string; bytes: Uint8Array; mimeType: 'image/png' | 'image/webp' } | null>(null);
  const [customName, setCustomName] = useState('');
  const [packName, setPackName] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<{ uri: string; size: { width: number; height: number } } | null>(null);
  const outbox = useStickerOutboxSummary();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  useEffect(() => {
    void bootstrapStickers();
  }, []);

  const pick = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        multiple: true,
        copyToCacheDirectory: true,
        // .wastickers has no registered MIME type, so accept anything and
        // sort it out by extension below.
        type: ['image/webp', 'application/zip', 'application/octet-stream', '*/*'],
      });
      if (res.canceled || !res.assets?.length) return;
      await importFiles(res.assets.map((a) => ({ uri: a.uri, name: a.name })));
    } catch {
      appAlert(t('stickers.import_failed_title'), t('stickers.import_failed_body'));
    }
  };

  /** Any mix: several packs, a pack and loose pictures, any size (#586). */
  const importFiles = async (files: { uri: string; name: string }[]) => {
    setBusy(true);
    try {
      const bundles = files.filter((a) => /\.(wastickers|zip)$/i.test(a.name));
      const loose = files.filter((a) => !/\.(wastickers|zip)$/i.test(a.name));
      const parts: ImportPreview[] = [];
      for (const b of bundles) parts.push(await previewFromBundle(b.uri, b.name));
      if (loose.length > 0) parts.push(await previewFromFiles(loose));
      const next = await settlePreview(mergePreviews(parts));

      setPreview(next);
      setPackName(next.packName);
    } catch {
      appAlert(t('stickers.import_failed_title'), t('stickers.import_failed_body'));
    } finally {
      setBusy(false);
    }
  };

  // Files the system opened the app with ("Open in" from Files or Safari).
  useFocusEffect(
    useCallback(() => {
      const waiting = takeIncomingStickerFiles();
      if (waiting.length > 0) void importFiles(waiting);
    }, []),
  );

  // One picture from the gallery, one sticker. The picture stays in hand when
  // it fails, so trying again is a tap and not another trip to the gallery.
  const createFromImage = async (uri: string, size?: { width: number; height: number }, edit?: StickerEdit) => {
    setBusy(true);
    try {
      const result = await createStickerFromImage(uri, size, edit);
      // Made on the device either way; offline it waits and goes up by itself.
      showToast(t(result === 'queued' ? 'stickers.saved_offline' : 'stickers.saved'));
    } catch (err) {
      const reason = err instanceof StickerPrepareError ? err.reason : 'upload';
      appAlert(t('stickers.create_failed_title'), t(`stickers.create_failed_${reason}`), [
        { text: t('stickers.create_retry'), onPress: () => void createFromImage(uri, size, edit) },
        { text: t('common.cancel'), style: 'cancel' },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const pickImageForSticker = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: false,
      quality: 1,
    });
    const asset = res.assets?.[0];
    if (res.canceled || !asset) return;
    // Straight to the editor, which opens with the automatic fit applied: one tap saves.
    setEditing({ uri: asset.uri, size: { width: asset.width, height: asset.height } });
  };

  const pickCustomEmoji = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        multiple: false,
        copyToCacheDirectory: true,
        type: ['image/webp', 'image/png'],
      });
      const asset = res.assets?.[0];
      if (res.canceled || !asset) return;
      if (asset.size != null && asset.size > MAX_STATIC_BYTES) {
        appAlert(t('stickers.custom_failed_title'), t('stickers.custom_invalid'));
        return;
      }
      const bytes = await readFileBytes(asset.uri);
      const validation = validateSticker(bytes);
      const mimeType = stickerMimeType(bytes);
      if (!validation.ok || !mimeType) {
        appAlert(t('stickers.custom_failed_title'), t('stickers.custom_invalid'));
        return;
      }
      const initialName = asset.name.replace(/\.(webp|png)$/i, '').slice(0, 64);
      setCustomPreview({ name: asset.name, bytes, mimeType });
      setCustomName(initialName);
    } catch {
      appAlert(t('stickers.custom_failed_title'), t('stickers.custom_invalid'));
    }
  };

  const confirmCustomEmoji = async () => {
    if (!customPreview || !customName.trim()) return;
    setBusy(true);
    let tempUri: string | null = null;
    try {
      tempUri = await writeTempFile(customPreview.name, customPreview.bytes);
      const media = await uploadMedia({
        uri: tempUri,
        name: customPreview.name,
        mimeType: customPreview.mimeType,
      });
      await addCustomEmoji({ media_id: media.id, name: customName.trim() });
      setCustomPreview(null);
      setCustomName('');
    } catch {
      appAlert(t('stickers.custom_failed_title'), t('stickers.custom_invalid'));
    } finally {
      if (tempUri) deleteTempFile(tempUri);
      setBusy(false);
    }
  };

  const confirmImport = async () => {
    if (!preview) return;
    setBusy(true);
    setProgress({ done: 0, total: preview.stickers.length });
    try {
      const body = await commitImport(preview, packName, (done, total) =>
        setProgress({ done, total }),
      );
      await importPack(body);
      setPreview(null);
      setPackName('');
    } catch (err) {
      const key = err instanceof Error ? err.message : '';
      appAlert(
        t('stickers.import_failed_title'),
        key === 'too_few_stickers'
          ? t('stickers.too_few', { min: MIN_STICKERS })
          : t('stickers.import_failed_body'),
      );
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  /**
   * Bulk import from a granted folder. One tap the first time; after that
   * the grant persists and re-scanning needs no prompt.
   */
  const importFolder = async () => {
    setBusy(true);
    try {
      const dir = (await savedFolder()) ?? (await requestFolder());
      if (!dir) return;

      setProgress({ done: 0, total: 0 });
      const scanned = await settlePreview(
        await scanFolder(dir, (done, total) => setProgress({ done, total })),
        Infinity,
      );
      if (scanned.stickers.length < MIN_STICKERS) {
        appAlert(t('stickers.import_failed_title'), t('stickers.too_few', { min: MIN_STICKERS }));
        return;
      }

      const chunks = splitIntoPacks(scanned, t('stickers.folder_pack_name'));
      for (const chunk of chunks) {
        const body = await commitImport(chunk, chunk.packName, (done, total) =>
          setProgress({ done, total }),
        );
        await importPack(body);
      }
      appAlert(
        t('stickers.folder_done_title'),
        t('stickers.folder_done_body', { packs: chunks.length, count: scanned.stickers.length }),
      );
    } catch {
      appAlert(t('stickers.import_failed_title'), t('stickers.folder_failed_body'));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const confirmDelete = (pack: StickerPackDTO) => {
    appAlert(t('stickers.delete_title'), t('stickers.delete_body', { name: pack.name }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('chats.delete'),
        style: 'destructive',
        onPress: () => {
          removePack(pack.id).catch(() =>
            appAlert(t('chats.action_failed_title'), t('chats.action_failed_body')),
          );
        },
      },
    ]);
  };

  const confirmDeleteCustomEmoji = (stickerId: string, name: string) => {
    appAlert(t('stickers.custom_remove_title'), t('stickers.custom_remove_body', { name }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('chats.delete'), style: 'destructive', onPress: () => {
        removeCustomEmoji(stickerId).catch(() => appAlert(t('chats.action_failed_title'), t('chats.action_failed_body')));
      } },
    ]);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <ScreenBackdrop />
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <Text style={[styles.title, { color: colors.text }]}>{t('stickers.title')}</Text>
        {folderImportSupported ? (
          <Pressable onPress={importFolder} hitSlop={12} style={styles.iconBtn} disabled={busy}>
            <Ionicons
              name="folder-open-outline"
              size={21}
              color={busy ? colors.textMuted : colors.textSecondary}
            />
          </Pressable>
        ) : null}
        <Pressable onPress={pickCustomEmoji} hitSlop={12} style={styles.iconBtn} disabled={busy} accessibilityRole="button" accessibilityLabel={t('stickers.add_custom_emoji')}>
          <Ionicons name="happy-outline" size={21} color={busy ? colors.textMuted : colors.primary} />
        </Pressable>
        {/* A pack someone already has (.wastickers or loose .webp files) keeps its own entry. */}
        <Pressable onPress={pick} hitSlop={12} style={styles.iconBtn} disabled={busy} accessibilityRole="button" accessibilityLabel={t('stickers.import_pack')}>
          <Ionicons name="archive-outline" size={21} color={busy ? colors.textMuted : colors.textSecondary} />
        </Pressable>
        <Pressable onPress={pickImageForSticker} hitSlop={12} style={styles.iconBtn} disabled={busy} accessibilityRole="button" accessibilityLabel={t('stickers.create_from_image')}>
          <Ionicons name="add" size={24} color={busy ? colors.textMuted : colors.primary} />
        </Pressable>
      </View>

      {editing ? (
        <StickerEditor
          uri={editing.uri}
          size={editing.size}
          onCancel={() => setEditing(null)}
          onSave={(edit) => {
            const picked = editing;
            setEditing(null);
            void createFromImage(picked.uri, picked.size, edit);
          }}
        />
      ) : null}

      {/* Stickers made while offline wait here and go up by themselves. */}
      {outbox.waiting + outbox.stuck + outbox.rejected > 0 ? (
        <View style={[styles.outbox, { backgroundColor: card }]}>
          <Text style={[styles.outboxText, { color: colors.textSecondary }]}>
            {outbox.rejected > 0
              ? t('stickers.outbox_rejected', { count: outbox.rejected })
              : outbox.stuck > 0
                ? t('stickers.outbox_stuck', { count: outbox.stuck })
                : t('stickers.outbox_waiting', { count: outbox.waiting })}
          </Text>
          {outbox.stuck > 0 ? (
            <Pressable onPress={() => void retryStickerOutbox(refreshStickerPacks)} hitSlop={8} accessibilityRole="button">
              <Text style={[styles.outboxAction, { color: colors.primary }]}>{t('stickers.create_retry')}</Text>
            </Pressable>
          ) : null}
          {outbox.rejected > 0 ? (
            <Pressable
              onPress={() => pendingStickers().filter((p) => p.rejected).forEach((p) => discardPendingSticker(p.id))}
              hitSlop={8}
              accessibilityRole="button">
              <Text style={[styles.outboxAction, { color: colors.primary }]}>{t('stickers.outbox_discard')}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {customPreview ? (
        <KeyboardAwareScrollView keyboardDismissMode={DRAG_AWAY} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>{t('stickers.custom_name')}</Text>
          <TextInput
            value={customName}
            onChangeText={setCustomName}
            placeholder={t('stickers.custom_name_placeholder')}
            placeholderTextColor={colors.textMuted}
            maxLength={64}
            style={[styles.input, { backgroundColor: colors.surface, color: colors.text }]}
            editable={!busy}
          />
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>{t('stickers.custom_preview')}</Text>
          <View style={[styles.customPreview, { backgroundColor: card }]}>
            <Image source={{ uri: toDataURI(customPreview.bytes, customPreview.mimeType) }} style={styles.customPreviewImage} contentFit="contain" />
          </View>
          <View style={styles.actions}>
            <Pressable onPress={() => setCustomPreview(null)} disabled={busy} style={[styles.btn, { backgroundColor: colors.surfaceMuted }]}>
              <Text style={[styles.btnText, { color: colors.text }]}>{t('common.cancel')}</Text>
            </Pressable>
            <Pressable onPress={confirmCustomEmoji} disabled={busy || !customName.trim()} style={[styles.btn, { backgroundColor: colors.primary, opacity: busy || !customName.trim() ? 0.6 : 1 }]}>
              {busy ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={[styles.btnText, { color: colors.onPrimary }]}>{t('stickers.custom_save')}</Text>}
            </Pressable>
          </View>
        </KeyboardAwareScrollView>
      ) : preview ? (
        <ImportSheet
          preview={preview}
          packName={packName}
          onChangeName={setPackName}
          onCancel={() => setPreview(null)}
          onConfirm={confirmImport}
          busy={busy}
          progress={progress}
        />
      ) : (
        <FlatList
          keyboardDismissMode={DRAG_AWAY}
          keyboardShouldPersistTaps="handled"
          data={packs}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            loaded ? (
              <View style={styles.empty}>
                <Ionicons name="happy-outline" size={48} color={colors.textMuted} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  {t('stickers.empty_title')}
                </Text>
                <Text style={[styles.emptyHint, { color: colors.textSecondary }]}>
                  {t('stickers.empty_hint')}
                </Text>
                <Pressable
                  onPress={pick}
                  style={[styles.cta, { backgroundColor: colors.primary }]}
                >
                  <Text style={[styles.ctaText, { color: colors.onPrimary }]}>
                    {t('stickers.import_cta')}
                  </Text>
                </Pressable>
                <Pressable onPress={pickCustomEmoji} disabled={busy} style={styles.linkBtn}>
                  <Ionicons name="happy-outline" size={18} color={colors.primary} />
                  <Text style={[styles.linkText, { color: colors.primary }]}>
                    {t('stickers.add_custom_emoji')}
                  </Text>
                </Pressable>
                {folderImportSupported ? (
                  <Pressable onPress={importFolder} disabled={busy} style={styles.linkBtn}>
                    <Ionicons name="folder-open-outline" size={18} color={colors.primary} />
                    <Text style={[styles.linkText, { color: colors.primary }]}>
                      {t('stickers.import_folder')}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : (
              <ActivityIndicator style={{ marginTop: Spacing.xl }} color={colors.primary} />
            )
          }
          renderItem={({ item }) => (
            <Animated.View entering={FadeIn} exiting={FadeOut} layout={Layout.springify()}>
              <Pressable
                onLongPress={() => confirmDelete(item)}
                style={({ pressed }) => [
                  styles.packRow,
                  { backgroundColor: card },
                  pressed && { backgroundColor: colors.surfaceMuted },
                ]}
              >
                <CachedImage
                  url={item.tray_url ?? item.stickers?.[0]?.url ?? ''}
                  style={styles.packTray}
                  contentFit="contain"
                />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.packName, { color: colors.text }]} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={[styles.packMeta, { color: colors.textSecondary }]} numberOfLines={1}>
                    {t('stickers.pack_meta', { count: item.count })}
                    {item.animated ? ` · ${t('stickers.animated')}` : ''}
                    {item.author ? ` · ${item.author}` : ''}
                  </Text>
                </View>
                <Pressable onPress={() => confirmDelete(item)} hitSlop={10}>
                  <Ionicons name="trash-outline" size={20} color={colors.danger} />
                </Pressable>
              </Pressable>
              {item.is_custom_emojis ? (
                <View style={styles.customEmojiList}>
                  {(item.stickers ?? []).map((sticker) => (
                    <View key={sticker.id} style={[styles.customEmojiRow, { backgroundColor: card }]}>
                      <CachedImage url={sticker.url} style={styles.customEmojiImage} contentFit="contain" />
                      <Text style={[styles.packName, { color: colors.text, flex: 1 }]} numberOfLines={1}>{sticker.name}</Text>
                      <Pressable onPress={() => confirmDeleteCustomEmoji(sticker.id, sticker.name ?? '')} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('stickers.custom_remove', { name: sticker.name ?? '' })}>
                        <Ionicons name="trash-outline" size={19} color={colors.danger} />
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}
            </Animated.View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

/** Review step: what will be imported, and what was skipped and why. */
function ImportSheet({
  preview,
  packName,
  onChangeName,
  onCancel,
  onConfirm,
  busy,
  progress,
}: {
  preview: ImportPreview;
  packName: string;
  onChangeName: (v: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
  busy: boolean;
  progress: { done: number; total: number } | null;
}) {
  const { colors, card } = useTheme();
  const enough = preview.stickers.length >= MIN_STICKERS;

  return (
    <KeyboardAwareScrollView keyboardDismissMode={DRAG_AWAY} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
      <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
        {t('stickers.pack_name')}
      </Text>
      <TextInput
        value={packName}
        onChangeText={onChangeName}
        placeholder={t('stickers.pack_name_placeholder')}
        placeholderTextColor={colors.textMuted}
        style={[styles.input, { backgroundColor: colors.surface, color: colors.text }]}
        editable={!busy}
      />

      <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
        {t('stickers.will_import', { count: preview.stickers.length })}
        {preview.animated ? ` · ${t('stickers.animated')}` : ''}
        {preview.stickers.some((s) => s.adjusted)
          ? ` · ${t('stickers.adjusted', { count: preview.stickers.filter((s) => s.adjusted).length })}`
          : ''}
      </Text>
      <View style={styles.previewGrid}>
        {preview.stickers.map((s, i) => (
          <Animated.View key={`${s.name}-${i}`} entering={FadeIn.delay(i * 20)}>
            <View style={[styles.previewCell, { backgroundColor: card }]}>
              <Image
                source={{ uri: toDataURI(s.bytes) }}
                style={styles.previewImg}
                contentFit="contain"
                autoplay
              />
            </View>
          </Animated.View>
        ))}
      </View>

      {preview.rejected.length > 0 ? (
        <View style={[styles.rejected, { backgroundColor: colors.surfaceMuted }]}>
          <Ionicons name="alert-circle-outline" size={18} color={colors.warning} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[styles.rejectedText, { color: colors.textSecondary }]}>
              {t('stickers.skipped', { count: preview.rejected.length })}
            </Text>
            {rejectSummary(preview.rejected).map((r) => (
              <Text key={r.reason} style={[styles.rejectedText, { color: colors.textSecondary }]}>
                {`${r.count} · ${t(rejectKey(r.reason))}`}
              </Text>
            ))}
          </View>
        </View>
      ) : null}

      {!enough ? (
        <Text style={[styles.warn, { color: colors.danger }]}>
          {t('stickers.too_few', { min: MIN_STICKERS })}
        </Text>
      ) : null}

      <View style={styles.actions}>
        <Pressable
          onPress={onCancel}
          disabled={busy}
          style={[styles.btn, { backgroundColor: colors.surfaceMuted }]}
        >
          <Text style={[styles.btnText, { color: colors.text }]}>{t('common.cancel')}</Text>
        </Pressable>
        <Pressable
          onPress={onConfirm}
          disabled={busy || !enough}
          style={[
            styles.btn,
            { backgroundColor: enough ? colors.primary : colors.surfaceMuted, opacity: busy ? 0.7 : 1 },
          ]}
        >
          {busy ? (
            <Text style={[styles.btnText, { color: colors.onPrimary }]}>
              {progress ? `${progress.done}/${progress.total}` : '…'}
            </Text>
          ) : (
            <Text style={[styles.btnText, { color: colors.onPrimary }]}>
              {t('stickers.import_confirm')}
            </Text>
          )}
        </Pressable>
      </View>
    </KeyboardAwareScrollView>
  );
}

/** Preview straight from memory — the files are not uploaded yet. */
function toDataURI(bytes: Uint8Array, mime = 'image/webp'): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return `data:${mime};base64,${global.btoa(binary)}`;
}

const styles = StyleSheet.create({
  outbox: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginHorizontal: Spacing.lg, marginBottom: Spacing.sm, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: Radii.md },
  outboxText: { ...Typography.caption, flex: 1 },
  outboxAction: { ...Typography.bodyStrong, fontSize: 13 },
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    height: 52,
  },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { ...Typography.h3, flex: 1, textAlign: 'center' },
  list: { padding: Spacing.md, gap: Spacing.sm },
  packRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radii.md,
  },
  packTray: { width: 44, height: 44 },
  packName: { ...Typography.bodyStrong },
  packMeta: { ...Typography.caption },
  empty: { alignItems: 'center', gap: Spacing.sm, paddingTop: Spacing.xl * 2 },
  emptyTitle: { ...Typography.h3 },
  emptyHint: { ...Typography.body, textAlign: 'center', paddingHorizontal: Spacing.xl },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.sm,
  },
  linkText: { ...Typography.body, fontWeight: '600' },
  cta: {
    marginTop: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.pill,
  },
  ctaText: { ...Typography.bodyStrong },
  sectionLabel: { ...Typography.caption, marginTop: Spacing.sm },
  input: {
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    ...Typography.body,
  },
  previewGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  previewCell: {
    width: 72,
    height: 72,
    borderRadius: Radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  previewImg: { width: '100%', height: '100%' },
  customPreview: { width: 160, height: 160, borderRadius: Radii.md, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  customPreviewImage: { width: 136, height: 136 },
  customEmojiList: { gap: Spacing.xs, marginTop: Spacing.xs },
  customEmojiRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.sm, borderRadius: Radii.md },
  customEmojiImage: { width: 40, height: 40 },
  rejected: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.sm,
    borderRadius: Radii.sm,
  },
  rejectedText: { ...Typography.caption, flex: 1 },
  warn: { ...Typography.caption },
  actions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.md },
  btn: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: Radii.md,
    alignItems: 'center',
  },
  btnText: { ...Typography.bodyStrong },
});
