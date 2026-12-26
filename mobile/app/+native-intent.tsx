import { takeOpenedExport } from '@/data/incoming-imports';
import { receiveOpened } from '@/data/incoming-share';
import { addIncomingStickerFile, isStickerPackUrl } from '@/data/incoming-sticker-files';

/**
 * Runs for every URL the system opens the app with, before the router sees it.
 *
 * A file opened with ZwoSocial from Files, Photos, Safari or another app
 * arrives as a `file://` path that matches no screen. A sticker pack (#586)
 * goes to its import, and so does a conversation exported from WhatsApp (#771).
 * Anything else is something to send, and the screen that asks where opens once
 * the app is in (`startReceivingShares`), because the chat list clears what was
 * opened before it. Every other URL goes through untouched.
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string {
  if (takeOpenedExport(path)) return initial ? '/' : '/whatsapp-import';
  if (isStickerPackUrl(path)) {
    addIncomingStickerFile(path);
    return '/stickers';
  }
  if (/^file:\/\//i.test(path)) {
    receiveOpened(path);
    // Nothing for the router to open: the app stays where it is.
    return initial ? '/' : '';
  }
  return path;
}
