import { addIncomingStickerFile, isStickerFileUrl } from '@/data/incoming-sticker-files';

/**
 * Runs for every URL the system opens the app with, before the router sees it.
 *
 * A sticker file opened from Files, Safari or another app (#586) arrives as a
 * `file://` path that matches no screen: keep it for the import screen and send
 * the router there. Every other URL goes through untouched.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  if (isStickerFileUrl(path)) {
    addIncomingStickerFile(path);
    return '/stickers';
  }
  return path;
}
