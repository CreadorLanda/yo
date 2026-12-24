import type { StickerDTO, StickerPackDTO } from './api/stickers';

export type StickerPickerSection = { id: string; label: string; stickers: StickerDTO[] };

/** Organizes the composer's library into its first-party keyboard sections. */
export function buildStickerPickerSections(
  packs: StickerPackDTO[],
  recents: StickerDTO[],
  labels: { recent: string; favorites: string; custom: string },
): StickerPickerSection[] {
  return [
    { id: '__recents__', label: labels.recent, stickers: recents },
    {
      id: '__favorites__',
      label: labels.favorites,
      stickers: packs.find((pack) => pack.is_favorites)?.stickers ?? [],
    },
    {
      id: '__custom_emojis__',
      label: labels.custom,
      stickers: packs.find((pack) => pack.is_custom_emojis)?.stickers ?? [],
    },
    ...packs
      .filter((pack) => !pack.is_favorites && !pack.is_custom_emojis)
      .map((pack) => ({ id: pack.id, label: pack.name, stickers: pack.stickers ?? [] })),
  ];
}

/** The page the tray opens on: the last ones used, or else the first where there is something to send. */
export function openingPage(pages: StickerPickerSection[]): string {
  return (pages.find((page) => page.stickers.length > 0) ?? pages[0]).id;
}
