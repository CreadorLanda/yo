import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';

import { uploadMedia } from './api/media';
import { getCurrentUser } from './auth-store';
import { createSticker, type StickerCreateResult } from './sticker-create';
import type { StickerEdit } from './sticker-edit';
import { flushStickerOutbox, queueSticker, watchStickerOutbox } from './sticker-outbox';
import { isRetryable } from './sticker-outbox-model';
import { prepareStickerFromImage } from './sticker-from-image';
import type { IntakePlan } from './sticker-intake';
import {
  createStickerPack,
  deleteStickerPack,
  getStickerPack,
  listStickerPacks,
  removeSticker as deleteSticker,
  saveCustomEmoji,
  saveSticker,
  type CreatePackBody,
  type StickerDTO,
  type StickerPackDTO,
} from './api/stickers';

/**
 * Imported sticker packs plus a local "recently used" tray, which is the
 * first thing the picker shows — same as every messenger.
 *
 * Recents are device-local on purpose: which stickers you reach for is a
 * usage habit, not account data worth syncing.
 */

const RECENTS_KEY = 'stickers.recents.v2';
const MAX_RECENTS = 24;

function recentsKey(): string {
  return `${RECENTS_KEY}.${getCurrentUser()?.id ?? 'anonymous'}`;
}

let packs: StickerPackDTO[] = [];
let recents: StickerDTO[] = [];
let loaded = false;
let inFlight: Promise<void> | null = null;

const listeners = new Set<() => void>();

function emit() {
  packs = [...packs];
  recents = [...recents];
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Goes up with each change made here: what was asked for before it is already old. */
let changes = 0;

/** Reads the packs. Whoever asks while they are being read waits for one that was asked after them. */
export function refreshStickerPacks(): Promise<void> {
  if (inFlight) {
    changes++;
    return inFlight;
  }
  const job: Promise<void> = (async () => {
    try {
      let from: number;
      do {
        from = changes;
        const list = await listStickerPacks();
        // The list endpoint omits the stickers themselves; fetch each pack so
        // the picker can render a grid without a request per tab switch.
        const full = await Promise.all(
          list.map((p) => getStickerPack(p.id).catch(() => ({ ...p, stickers: [] }))),
        );
        if (from !== changes) continue;
        packs = full;
        loaded = true;
        emit();
      } while (from !== changes);
    } catch {
      loaded = true;
    }
  })().finally(() => {
    if (inFlight === job) inFlight = null;
  });
  inFlight = job;
  return job;
}

export const currentStickerPacks = (): readonly StickerPackDTO[] => packs;

/** A pack as the server has just given it: on the screen now, and not after everything is read again. */
export function putStickerPack(pack: StickerPackDTO): void {
  changes++;
  packs = packs.some((p) => p.id === pack.id) ? packs.map((p) => (p.id === pack.id ? pack : p)) : [pack, ...packs];
  emit();
}

/** Takes a sticker off the screen. The server is asked by whoever calls. */
export function dropSticker(id: string): void {
  changes++;
  packs = packs.map((p) => (p.stickers?.some((s) => s.id === id) ? { ...p, stickers: p.stickers.filter((s) => s.id !== id), count: p.count - 1 } : p));
  emit();
}

export async function bootstrapStickers(): Promise<void> {
  watchStickerOutbox(refreshStickerPacks);
  void flushStickerOutbox(refreshStickerPacks);
  try {
    const key = recentsKey();
    const raw = await SecureStore.getItemAsync(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        recents = parsed as StickerDTO[];
        emit();
      }
    }
  } catch {
    /* start with an empty tray rather than blocking the picker */
  }
  await refreshStickerPacks();
}

export function noteStickerUsed(sticker: StickerDTO): void {
  recents = [sticker, ...recents.filter((s) => s.id !== sticker.id)].slice(0, MAX_RECENTS);
  emit();
  void SecureStore.setItemAsync(recentsKey(), JSON.stringify(recents)).catch(() => {});
}

/**
 * One picture from the gallery becomes one sticker in the person's own
 * library. They choose nothing: format, size and compression are fitted here
 * (sticker-from-image), and no pack is made, so the three-item minimum for a
 * pack does not apply. Throws StickerPrepareError for a picture that cannot
 * be turned into a sticker; any other error is the upload or the save.
 */
export async function createStickerFromImage(
  uri: string,
  size?: { width: number; height: number },
  edit?: StickerEdit,
): Promise<StickerCreateResult> {
  return createSticker(
    {
      prepare: (u, sz, e) => prepareStickerFromImage(u, sz, e as StickerEdit | undefined),
      upload: uploadMedia,
      save: (media_id) => saveSticker({ media_id }),
      refresh: refreshStickerPacks,
      queue: queueForUpload,
      retryable: (err) => isRetryable(err as { status?: number }),
    },
    uri,
    size,
    edit,
  );
}

/** The same for a file that is already here: as it is when it can be, or fitted. `save` puts it in the library. */
export async function createStickerFromFile(
  uri: string,
  plan: Exclude<IntakePlan, { action: 'reject' }>,
  save: (mediaId: string) => Promise<unknown>,
): Promise<StickerCreateResult> {
  return createSticker(
    {
      prepare: async (u) =>
        plan.action === 'keep' ? { uri: u, mime: 'image/webp' } : prepareStickerFromImage(u, plan.info),
      upload: uploadMedia,
      save,
      refresh: refreshStickerPacks,
      queue: queueForUpload,
      retryable: (err) => isRetryable(err as { status?: number }),
    },
    uri,
  );
}

async function queueForUpload(prepared: { uri: string }): Promise<void> {
  await queueSticker(prepared);
  void flushStickerOutbox(refreshStickerPacks);
}

export async function importPack(body: CreatePackBody): Promise<StickerPackDTO> {
  const pack = await createStickerPack(body);
  await refreshStickerPacks();
  return pack;
}

export async function addCustomEmoji(body: { media_id: string; name: string }): Promise<StickerPackDTO> {
  const pack = await saveCustomEmoji(body);
  await refreshStickerPacks();
  return pack;
}

export async function removeCustomEmoji(stickerId: string): Promise<void> {
  await deleteSticker(stickerId);
  recents = recents.filter((sticker) => sticker.id !== stickerId);
  await refreshStickerPacks();
  void SecureStore.setItemAsync(recentsKey(), JSON.stringify(recents)).catch(() => {});
}

export async function removePack(id: string): Promise<void> {
  const before = packs;
  packs = packs.filter((p) => p.id !== id);
  // Drop its stickers from the recents tray too, or they render as broken.
  recents = recents.filter((s) => !before.find((p) => p.id === id)?.stickers?.some((x) => x.id === s.id));
  emit();
  try {
    await deleteStickerPack(id);
    void SecureStore.setItemAsync(recentsKey(), JSON.stringify(recents)).catch(() => {});
  } catch {
    packs = before;
    emit();
    throw new Error('pack_delete_failed');
  }
}

export function useStickerPacks(): { packs: StickerPackDTO[]; loaded: boolean } {
  const list = useSyncExternalStore(
    subscribe,
    () => packs,
    () => packs,
  );
  return { packs: list, loaded };
}

export function useRecentStickers(): StickerDTO[] {
  return useSyncExternalStore(
    subscribe,
    () => recents,
    () => recents,
  );
}

/** Drop packs and recents on sign-out. */
export function resetStickerStore(): void {
  changes++;
  packs = [];
  recents = [];
  loaded = false;
  inFlight = null;
  emit();
}
