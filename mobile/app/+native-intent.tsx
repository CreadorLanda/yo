import { Keyboard } from 'react-native';

import { addIncomingStickerFile, isStickerFileUrl } from '@/data/incoming-sticker-files';
import { routeForUrl } from '@/data/official-link-route';

/**
 * Runs for every URL the system opens the app with, before the router sees it.
 *
 * A sticker file opened from Files, Safari or another app (#586) arrives as a
 * `file://` path that matches no screen: keep it for the import screen and send
 * the router there. One of our own short addresses (`/z/…`, `/c/…`) is no screen
 * either: it goes to the one that it stands for, also when the app is already open.
 * Every other URL goes through untouched. The keyboard of whatever was being
 * written stays behind: it would lie over the page that comes.
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string {
  if (!initial) Keyboard.dismiss();
  if (isStickerFileUrl(path)) {
    addIncomingStickerFile(path);
    return '/stickers';
  }
  return routeForUrl(path) ?? path;
}
