/**
 * What each platform gets when someone shares their profile (#285).
 *
 * Pure, so the per-platform choices can be tested without a device. Only what
 * the profile already shows publicly goes out: the `@username` and the public
 * profile link. Names, bios and other personal data never enter a URL.
 */
import { officialHosts, officialLinkUrl } from '@/data/link-policy';

export type ShareTarget = 'whatsapp' | 'messenger' | 'facebook' | 'image' | 'copy' | 'more';

export const SHARE_TARGETS: ShareTarget[] = ['whatsapp', 'messenger', 'facebook', 'image', 'copy', 'more'];

/** The profile card is laid out at this size; exports keep its proportions. */
const CARD = { width: 320, height: 390 };

export type ShareImage = { width: number; height: number };

export type ShareMode =
  /** Opens the app's own composer with the text and link; falls back to the system sheet. */
  | 'link'
  /** Share the card image through the system sheet and put the link on the clipboard. */
  | 'image'
  | 'copy'
  | 'system';

export type ShareSpec = {
  mode: ShareMode;
  /** Card export size; null when no image is sent. */
  image: ShareImage | null;
  /** Native URL that opens the platform's composer, for `link` mode. */
  openUrl: string | null;
};

/** Public profile URL, or null if there is no username to link to. */
export function profileShareUrl(username: string, host = officialHosts()[0]): string | null {
  const id = username.trim().replace(/^@/, '');
  if (!id) return null;
  return officialLinkUrl({ type: 'profile', id }, host);
}

function sized(width: number): ShareImage {
  return { width, height: Math.round((width * CARD.height) / CARD.width) };
}

/**
 * `image` is the card as a PNG through the system sheet, which lists whichever apps
 * the device has (Instagram, TikTok, ...). It is labelled for what it does: opening
 * those apps directly cannot be verified without a device.
 */
export function shareSpec(target: ShareTarget, url: string, text: string): ShareSpec {
  const link = encodeURIComponent(url);
  switch (target) {
    case 'whatsapp':
      return { mode: 'link', image: null, openUrl: `https://wa.me/?text=${encodeURIComponent(text)}` };
    case 'messenger':
      return { mode: 'link', image: null, openUrl: `fb-messenger://share?link=${link}` };
    case 'facebook':
      return { mode: 'link', image: null, openUrl: `https://www.facebook.com/sharer/sharer.php?u=${link}` };
    case 'image':
      return { mode: 'image', image: sized(1080), openUrl: null };
    case 'copy':
      return { mode: 'copy', image: null, openUrl: null };
    default:
      return { mode: 'system', image: sized(1080), openUrl: null };
  }
}
