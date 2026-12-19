import { uploadMedia } from './api/media';
import { type CreatePackBody, type StickerInput } from './api/stickers';
import { readFileBytes, writeTempFile } from './file-bytes';
import {
  isPNG,
  previewFromBundleBytes,
  type ImportCandidate,
  type ImportPreview,
} from './sticker-bundle';
import { MAX_STICKERS, MIN_STICKERS, stickerMimeType, validateSticker } from './sticker-format';
import { planSticker } from './sticker-intake';
import { fitSticker, fitTray } from './sticker-normalize';

export { previewFromBundleBytes, type ImportCandidate, type ImportPreview };

/**
 * Turning files the user picked into a sticker pack.
 *
 * Two shapes are supported:
 *   - loose .webp files, which the user selects directly
 *   - a .wastickers bundle, which is a ZIP the user exported from a
 *     sticker-maker app
 *
 * The bundle layout is not strictly standardised across the apps that
 * produce it, so metadata is read defensively and we fall back to deriving
 * the pack from the files themselves rather than failing the import.
 */




/** Build a preview from loose files the user picked (WebP, PNG or JPEG, any size). */
export async function previewFromFiles(
  files: { uri: string; name: string }[],
): Promise<ImportPreview> {
  const stickers: ImportCandidate[] = [];
  const toFit: ImportCandidate[] = [];
  const rejected: ImportCandidate[] = [];

  let rank = 0;
  for (const f of files) {
    let bytes: Uint8Array;
    try {
      bytes = await readFileBytes(f.uri);
    } catch {
      rejected.push({ name: f.name, bytes: new Uint8Array(), info: null, rejected: 'unreadable' });
      continue;
    }
    const plan = planSticker(bytes);
    if (plan.action === 'keep') stickers.push({ name: f.name, bytes, info: plan.info, rank: rank++ });
    else if (plan.action === 'fit') toFit.push({ name: f.name, bytes, info: null, rank: rank++ });
    else rejected.push({ name: f.name, bytes: new Uint8Array(), info: null, rejected: plan.reason });
  }

  return { packName: '', author: '', animated: stickers.some((s) => s.info?.animated), stickers, toFit, rejected };
}

/** Build a preview from a .wastickers / .zip bundle on disk. */
export async function previewFromBundle(uri: string, fileName: string): Promise<ImportPreview> {
  return previewFromBundleBytes(await readFileBytes(uri), fileName);
}

/**
 * Join what several picks produced: more than one pack, or a pack and loose
 * files, in one go. The first bundle names the pack.
 */
export function mergePreviews(previews: ImportPreview[]): ImportPreview {
  if (previews.length === 1) return previews[0];
  const first = previews.find((p) => p.packName || p.author) ?? previews[0];
  let offset = 0;
  const shift = (list: ImportCandidate[] | undefined) =>
    (list ?? []).map((c) => ({ ...c, rank: (c.rank ?? 0) + offset }));
  const stickers: ImportCandidate[] = [];
  const toFit: ImportCandidate[] = [];
  for (const p of previews) {
    stickers.push(...shift(p.stickers));
    toFit.push(...shift(p.toFit));
    offset += 10_000;
  }
  return {
    packName: first.packName,
    author: first.author,
    sourceId: previews.length === 1 ? first.sourceId : undefined,
    animated: previews.some((p) => p.animated),
    stickers,
    toFit,
    tray: first.tray,
    trayRaw: first.trayRaw,
    rejected: previews.flatMap((p) => p.rejected),
  };
}

/**
 * The step that makes a preview uploadable: redraw every still picture that is
 * not already a 512 x 512 WebP (centred, whole, never cropped), fit or make
 * the pack's icon, and cut the list to what one pack holds. Pictures that
 * cannot be fitted move to `rejected` with the reason (#586).
 */
export async function settlePreview(preview: ImportPreview, limit = MAX_STICKERS): Promise<ImportPreview> {
  const stickers = [...preview.stickers];
  const rejected = [...preview.rejected];

  for (const c of preview.toFit ?? []) {
    let out: Uint8Array | null = null;
    try {
      out = fitSticker(c.bytes);
    } catch {
      out = null;
    }
    const checked = out ? validateSticker(out) : null;
    if (out && checked?.ok) {
      stickers.push({ ...c, name: c.name.replace(/\.[^.]+$/, '') + '.webp', bytes: out, info: checked.info, adjusted: true });
    } else {
      // Drawn but still too heavy, or not decodable at all.
      rejected.push({ name: c.name, bytes: new Uint8Array(), info: null, rejected: out ? 'too_large' : 'unreadable' });
    }
  }
  stickers.sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));

  let tray = preview.tray;
  if (!tray && preview.trayRaw) {
    const fitted = safeFit(fitTray, preview.trayRaw.bytes);
    if (fitted) tray = { name: 'tray.webp', bytes: fitted, info: null, adjusted: true };
  }
  // No usable icon: make one from the first sticker, as the format asks for one.
  if (!tray && stickers.length > 0) {
    const made = safeFit(fitTray, stickers[0].bytes);
    if (made) tray = { name: 'tray.webp', bytes: made, info: null, adjusted: true };
  }

  const kept = stickers.slice(0, limit);
  const overflow = stickers.slice(limit).map((c) => ({ ...c, bytes: new Uint8Array(), rejected: 'too_many' }));
  return {
    ...preview,
    toFit: [],
    trayRaw: undefined,
    tray,
    stickers: kept,
    animated: kept.some((s) => s.info?.animated),
    rejected: [...rejected, ...overflow],
  };
}

function safeFit(fit: (b: Uint8Array) => Uint8Array | null, bytes: Uint8Array): Uint8Array | null {
  try {
    return fit(bytes);
  } catch {
    return null;
  }
}

export type UploadProgress = (done: number, total: number) => void;

/**
 * Upload every accepted file, then create the pack. Uploads run one at a
 * time on purpose: a pack is up to 30 files and firing them all at once
 * makes a phone on mobile data time out.
 */
export async function commitImport(
  preview: ImportPreview,
  packName: string,
  onProgress?: UploadProgress,
): Promise<CreatePackBody> {
  if (preview.stickers.length < MIN_STICKERS) {
    throw new Error('too_few_stickers');
  }

  const total = preview.stickers.length + (preview.tray ? 1 : 0);
  let done = 0;

  const stickers: StickerInput[] = [];
  for (const s of preview.stickers) {
    const uri = await writeTempFile(s.name, s.bytes);
    const media = await uploadMedia({
      uri,
      name: s.name,
      mimeType: stickerMimeType(s.bytes) ?? 'application/octet-stream',
    });
    stickers.push({ media_id: media.id, emojis: s.emojis });
    onProgress?.(++done, total);
  }

  let trayId: string | undefined;
  if (preview.tray) {
    const uri = await writeTempFile(preview.tray.name, preview.tray.bytes);
    const mime = isPNG(preview.tray.name) ? 'image/png' : 'image/webp';
    const media = await uploadMedia({ uri, name: preview.tray.name, mimeType: mime });
    trayId = media.id;
    onProgress?.(++done, total);
  }

  return {
    name: packName.trim() || preview.packName || 'Stickers',
    author: preview.author,
    tray_media_id: trayId,
    source_id: preview.sourceId,
    animated: preview.animated,
    stickers,
  };
}
