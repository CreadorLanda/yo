import { unzipSync } from 'fflate';

import { type WebPInfo } from './sticker-format';
import { planSticker, planTray, sniffImage } from './sticker-intake';
import { TRAY_DIMENSION } from './sticker-format';

/**
 * Reading a .wastickers bundle.
 *
 * Kept free of file/network imports so the parsing can be exercised
 * against a real archive without a device — the layout is not strictly
 * standardised across the apps that produce these, so it needs testing.
 */

export type ImportCandidate = {
  name: string;
  bytes: Uint8Array;
  /** Non-null once the file passes sticker validation. */
  info: WebPInfo | null;
  /** Set when the file was rejected; carries a reason key for i18n. */
  rejected?: string;
  emojis?: string;
  /** Set once the picture was redrawn to fit the format (#586). */
  adjusted?: boolean;
  /** Where it goes among the others; bundles list their stickers in a deliberate order. */
  rank?: number;
};

export type ImportPreview = {
  packName: string;
  author: string;
  sourceId?: string;
  animated: boolean;
  stickers: ImportCandidate[];
  tray?: ImportCandidate;
  /** Still pictures that need redrawing to 512 x 512 before they can go up (see settlePreview). */
  toFit?: ImportCandidate[];
  /** An icon that is not 96 x 96 yet; settlePreview fits it, or makes one. */
  trayRaw?: ImportCandidate;
  /** Files we could not use, kept so the UI can explain what was skipped. */
  rejected: ImportCandidate[];
};

export const isWebP = (n: string) => n.toLowerCase().endsWith('.webp');
export const isPNG = (n: string) => n.toLowerCase().endsWith('.png');
export const isImageName = (n: string) => /\.(webp|png|jpe?g)$/i.test(n);
export const baseName = (p: string) => p.split('/').pop() ?? p;

export function previewFromBundleBytes(zipped: Uint8Array, fileName: string): ImportPreview {
  const entries = unzipSync(zipped);

  const meta = readBundleMetadata(entries);
  const stickers: ImportCandidate[] = [];
  const toFit: ImportCandidate[] = [];
  const rejected: ImportCandidate[] = [];
  let tray: ImportCandidate | undefined;
  let trayRaw: ImportCandidate | undefined;
  const rank = new Map(meta.order.map((n, i) => [baseName(n), i]));
  let seq = 0;

  for (const [path, bytes] of Object.entries(entries)) {
    const name = baseName(path);
    if (!isImageName(name) || name.startsWith('.') || path.includes('__MACOSX/')) continue;

    // The declared tray, or any 96x96 image when metadata is missing.
    const declared = !!meta.trayFile && name === baseName(meta.trayFile);
    const looksLikeTray = (() => {
      const info = sniffImage(bytes);
      return !!info && info.width === TRAY_DIMENSION && info.height === TRAY_DIMENSION;
    })();
    if (declared || (!tray && !trayRaw && looksLikeTray)) {
      const plan = planTray(bytes);
      if (plan?.action === 'keep') tray = { name, bytes, info: null };
      else if (plan?.action === 'fit') trayRaw = { name, bytes, info: null };
      // Unusable icon: the pack gets one made from its first sticker.
      continue;
    }

    const plan = planSticker(bytes);
    const at = rank.get(name) ?? 1000 + seq++;
    if (plan.action === 'keep') {
      stickers.push({ name, bytes, info: plan.info.format === 'webp' ? plan.info : null, emojis: meta.emojisByFile[name] ?? '', rank: at });
    } else if (plan.action === 'fit') {
      toFit.push({ name, bytes, info: null, emojis: meta.emojisByFile[name] ?? '', rank: at });
    } else {
      rejected.push({ name, bytes: new Uint8Array(), info: null, rejected: plan.reason });
    }
  }

  stickers.sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));

  return {
    packName: meta.name || fileName.replace(/\.(wastickers|zip)$/i, ''),
    author: meta.publisher,
    sourceId: meta.identifier,
    animated: meta.animated || stickers.some((s) => s.info?.animated),
    stickers,
    tray,
    trayRaw,
    toFit,
    rejected,
  };
}

type BundleMeta = {
  name: string;
  publisher: string;
  identifier?: string;
  trayFile?: string;
  animated: boolean;
  order: string[];
  emojisByFile: Record<string, string>;
};

/**
 * Bundles from different apps disagree on the metadata file, so we scan
 * every JSON entry and take the first that looks like a pack descriptor.
 * A bundle with no usable metadata still imports — we just derive
 * everything from the files.
 */
function readBundleMetadata(entries: Record<string, Uint8Array>): BundleMeta {
  const empty: BundleMeta = {
    name: '',
    publisher: '',
    animated: false,
    order: [],
    emojisByFile: {},
  };

  for (const [path, bytes] of Object.entries(entries)) {
    if (!path.toLowerCase().endsWith('.json')) continue;
    let parsed: any;
    try {
      parsed = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      continue;
    }
    // Either a bare pack object or the {sticker_packs:[…]} wrapper.
    const pack = Array.isArray(parsed?.sticker_packs) ? parsed.sticker_packs[0] : parsed;
    if (!pack || typeof pack !== 'object') continue;
    if (!pack.stickers && !pack.name && !pack.identifier) continue;

    const emojisByFile: Record<string, string> = {};
    const order: string[] = [];
    for (const s of pack.stickers ?? []) {
      const file = s?.image_file ?? s?.image ?? s?.file;
      if (typeof file !== 'string') continue;
      order.push(file);
      const emojis = Array.isArray(s?.emojis) ? s.emojis.join('') : (s?.emojis ?? '');
      if (emojis) emojisByFile[baseName(file)] = String(emojis);
    }

    return {
      name: String(pack.name ?? pack.title ?? ''),
      publisher: String(pack.publisher ?? pack.author ?? ''),
      identifier: pack.identifier ? String(pack.identifier) : undefined,
      trayFile: pack.tray_image_file ?? pack.tray_image ?? undefined,
      animated: Boolean(pack.animated_sticker_pack ?? pack.animated ?? false),
      order,
      emojisByFile,
    };
  }
  return empty;
}

