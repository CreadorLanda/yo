/**
 * The steps from one picture to one saved sticker, with the work behind each
 * step handed in. That keeps the order, which is what matters (nothing is
 * uploaded for a picture that could not be prepared, nothing is saved for an
 * upload that failed), testable without a network or a renderer. The store
 * binds the real ones.
 */
export type StickerCreateSteps = {
  prepare: (
    uri: string,
    size?: { width: number; height: number },
  ) => Promise<{ uri: string; mime: string }>;
  upload: (file: { uri: string; name: string; mimeType: string }) => Promise<{ id: string }>;
  save: (mediaId: string) => Promise<unknown>;
  refresh: () => Promise<unknown>;
};

export async function createSticker(
  steps: StickerCreateSteps,
  uri: string,
  size?: { width: number; height: number },
): Promise<void> {
  const prepared = await steps.prepare(uri, size);
  const media = await steps.upload({
    uri: prepared.uri,
    name: `sticker-${Date.now()}.webp`,
    mimeType: prepared.mime,
  });
  await steps.save(media.id);
  await steps.refresh();
}
