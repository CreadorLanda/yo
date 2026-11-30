import { api } from '@/data/api/client';
import { safePreviewUrl } from '@/data/link-policy';
import { sanitizePreview, type LinkPreview } from '@/data/link-preview';

const cache = new Map<string, Promise<LinkPreview | null>>();

/**
 * Send only the candidate URL through the server's DNS-pinned, redirect-blocking
 * proxy. The surrounding draft is never included and is sealed when sent.
 */
export function fetchLinkPreview(rawURL: string): Promise<LinkPreview | null> {
  const url = safePreviewUrl(rawURL);
  if (!url) return Promise.resolve(null);
  const known = cache.get(url);
  if (known) return known;
  const pending = api
    .post<LinkPreview | null>('/api/link-preview', { url })
    .then((preview) => (preview ? sanitizePreview(preview) : null))
    .catch(() => null);
  cache.set(url, pending);
  // A transient API/network failure may succeed on the next draft.
  void pending.then((preview) => {
    if (!preview) cache.delete(url);
  });
  return pending;
}
