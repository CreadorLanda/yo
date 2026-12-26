/**
 * Sticker files the system hands to the app: "Open in" from Files, Safari or a
 * sticker app on an iPhone (#586). A pack comes straight here; a picture or a
 * .zip may be something to send, so the share screen asks and leaves it here
 * when the person wants stickers of it. The import screen takes them.
 */
const IMPORTABLE = /\.(wastickers|zip|webp|png|jpe?g)(\?.*)?$/i;

/** Whether a URL the system opened us with is a file we can import. */
export function isStickerFileUrl(url: string): boolean {
  if (!/^file:\/\//i.test(url)) return false;
  return IMPORTABLE.test(safeDecode(url));
}

/** Made only of stickers, whatever else it could be: there is nobody to send it to. */
export function isStickerPackUrl(url: string): boolean {
  return /^file:\/\//i.test(url) && /\.wastickers(\?.*)?$/i.test(safeDecode(url));
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/** The file name at the end of a file URL, for the preview and for telling a bundle apart. */
export function fileNameOf(url: string): string {
  const path = safeDecode(url.split('?')[0]);
  return path.split('/').pop() || 'sticker';
}

let pending: { uri: string; name: string }[] = [];

/** Remember a file the system opened us with. Several can arrive one after another. */
export function addIncomingStickerFile(url: string): void {
  if (!isStickerFileUrl(url)) return;
  if (pending.some((p) => p.uri === url)) return;
  pending = [...pending, { uri: url, name: fileNameOf(url) }];
}

/** Take what is waiting; the import screen calls this when it opens. */
export function takeIncomingStickerFiles(): { uri: string; name: string }[] {
  const out = pending;
  pending = [];
  return out;
}
