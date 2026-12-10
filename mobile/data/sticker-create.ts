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
    edit?: unknown,
  ) => Promise<{ uri: string; mime: string }>;
  upload: (file: { uri: string; name: string; mimeType: string }) => Promise<{ id: string }>;
  save: (mediaId: string) => Promise<unknown>;
  refresh: () => Promise<unknown>;
  /**
   * Keep the finished file to upload later. The sticker already exists, it was
   * made on the device; only the upload is missing.
   */
  queue: (prepared: { uri: string; mime: string }) => Promise<unknown>;
  /** Whether a failed upload is worth keeping for another try (offline, server busy). */
  retryable: (error: unknown) => boolean;
};

export type StickerCreateResult = 'saved' | 'queued';

export async function createSticker(
  steps: StickerCreateSteps,
  uri: string,
  size?: { width: number; height: number },
  edit?: unknown,
): Promise<StickerCreateResult> {
  // A picture that cannot be prepared is the person's to fix: nothing is queued.
  const prepared = await steps.prepare(uri, size, edit);
  try {
    const media = await steps.upload({
      uri: prepared.uri,
      name: `sticker-${Date.now()}.webp`,
      mimeType: prepared.mime,
    });
    await steps.save(media.id);
  } catch (err) {
    // Offline, or the server not answering: the sticker is made, keep it and
    // send it when it can be. A refusal for good is shown, not hidden in a queue.
    if (!steps.retryable(err)) throw err;
    await steps.queue(prepared);
    return 'queued';
  }
  await steps.refresh();
  return 'saved';
}
