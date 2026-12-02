import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import {
  MAX_IMAGE_CHARS,
  parsePageMeta,
  sanitizePreview,
  type LinkPreview,
} from '@/data/link-preview';
import { isSafePreviewUrl } from '@/data/link-policy';

/**
 * Build a link preview on this device (#353): read the page, then shrink its
 * card image to a thumbnail that rides inside the encrypted message.
 *
 * Only the sender does this. The receiver draws what arrived and never
 * touches the page, so opening a chat does not tell a website who read it.
 */

const PAGE_TIMEOUT_MS = 6000;
const MAX_PAGE_BYTES = 2 * 1024 * 1024;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const THUMB_WIDTH = 320;

const cache = new Map<string, Promise<LinkPreview | null>>();

/** A preview for `url`, or null when the page offers none. Never throws. */
export function fetchLinkPreview(url: string): Promise<LinkPreview | null> {
  const known = cache.get(url);
  if (known) return known;
  const pending = build(url).catch(() => null);
  cache.set(url, pending);
  // A failure may be the network; let the next draft try again.
  void pending.then((p) => {
    if (!p) cache.delete(url);
  });
  return pending;
}

async function build(url: string): Promise<LinkPreview | null> {
  if (!isSafePreviewUrl(url)) return null;
  const page = await fetchPage(url);
  if (!page) return null;
  const meta = parsePageMeta(page.html, page.finalUrl);
  if (!meta) return null;
  const image = meta.imageUrl ? await thumbnail(meta.imageUrl).catch(() => undefined) : undefined;
  return sanitizePreview({
    url,
    title: meta.title,
    description: meta.description,
    site: meta.site,
    image,
  });
}

async function thumbnail(url: string): Promise<string | undefined> {
  if (!isSafePreviewUrl(url)) return undefined;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PAGE_TIMEOUT_MS);
  const source = new File(Paths.cache, `link-preview-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const outputs: string[] = [];
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      redirect: 'error',
      credentials: 'omit',
      headers: { Accept: 'image/jpeg,image/png,image/webp' },
    });
    if (!response.ok || !/^image\/(jpeg|png|webp)$/i.test(response.headers.get('content-type') ?? '')) return undefined;
    const length = Number(response.headers.get('content-length'));
    if (!Number.isFinite(length) || length <= 0 || length > MAX_IMAGE_BYTES) return undefined;
    const bytes = await readBounded(response, MAX_IMAGE_BYTES);
    if (!bytes) return undefined;
    source.write(bytes);
    const rendered = await ImageManipulator.manipulate(source.uri).resize({ width: THUMB_WIDTH }).renderAsync();
    for (const compress of [0.6, 0.4]) {
      const output = await rendered.saveAsync({ format: SaveFormat.JPEG, compress, base64: true });
      outputs.push(output.uri);
      const data = output.base64 ? `data:image/jpeg;base64,${output.base64}` : undefined;
      if (data && data.length <= MAX_IMAGE_CHARS) return data;
    }
    return undefined;
  } finally {
    clearTimeout(timer);
    try {
      if (source.exists) source.delete();
      for (const uri of outputs) {
        const file = new File(uri);
        if (file.exists) file.delete();
      }
    } catch {
      // Temporary cache cleanup is best effort.
    }
  }
}

async function fetchPage(url: string): Promise<{ html: string; finalUrl: string } | null> {
  if (!isSafePreviewUrl(url)) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), PAGE_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1',
        // Sites like Wikipedia refuse the HTTP library's default agent; this
        // says plainly what is asking, and nothing about who.
        'User-Agent': 'Mozilla/5.0 (compatible; ZwoSocial-LinkPreview/1.0)',
      },
      // No cookies: the preview is not a visit by this person's account.
      credentials: 'omit',
      // A redirect can turn a public URL into a request to a private host.
      redirect: 'error',
    });
    if (!res.ok) return null;
    const type = res.headers.get('content-type') ?? '';
    if (type && !/text\/html|application\/xhtml/i.test(type)) return null;
    const length = Number(res.headers.get('content-length') ?? 0);
    if (length > MAX_PAGE_BYTES) return null;
    const bytes = await readBounded(res, MAX_PAGE_BYTES);
    if (!bytes) return null;
    const html = new TextDecoder().decode(bytes);
    const finalUrl = res.url || url;
    if (!isSafePreviewUrl(finalUrl)) return null;
    return { html: html.slice(0, MAX_PAGE_BYTES), finalUrl };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Stop reading at the cap; never buffer an unbounded response before checking. */
async function readBounded(response: Response, maxBytes: number): Promise<Uint8Array | null> {
  const reader = response.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    const result = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      result.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return result;
  } catch {
    await reader.cancel().catch(() => {});
    return null;
  } finally {
    reader.releaseLock();
  }
}
