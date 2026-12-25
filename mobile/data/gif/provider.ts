import { api, ApiError } from '@/data/api/client';

/**
 * The provider's key for this app, from our server (#751). Null when there is
 * no search: the server has no key, is older than this, or names a provider
 * this app does not know. It is asked for once; a failure can be tried again.
 */
let key: Promise<string | null> | null = null;

export function gifKey(): Promise<string | null> {
  key ??= api.get<{ provider?: { name?: string; key?: string } | null }>('/api/gifs/provider').then(
    ({ provider }) => (provider?.name === 'klipy' && provider.key) || null,
    (err) => {
      if (err instanceof ApiError && err.status === 404) return null;
      key = null;
      throw err;
    },
  );
  return key;
}

export function resetGifProvider(): void {
  key = null;
}
